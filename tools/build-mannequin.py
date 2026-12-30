"""Sculpt the measurement mannequin from the CC0 MakeHuman base mesh with Blender.

Usage:  pip install bpy numpy     (Blender 5.x as a Python module)
        python tools/build-mannequin.py [--preview DIR [male|female]]
Reads assets/human.json, writes assets/mannequin.glb.

The GLB holds one mesh: the base positions are the male shape, the morph target
"female" is the female shape. COLOR_0.r is baked ambient occlusion and
COLOR_0.g marks the arms, so torso cross-sections can ignore them.
"""
import json, math, sys
from pathlib import Path
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'assets' / 'mannequin.glb'
TARGET_TRIS = 17000


def smoothstep(a, b, x):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def bump(z, center, width):
    return np.exp(-((z - center) / width) ** 2)


# ---------------------------------------------------------------- base mesh
# Blender axes: x = subject's left, -y = front, z = up. Units are metres.
bpy.ops.wm.read_factory_settings(use_empty=True)
source = next(m for m in json.loads((ROOT / 'assets/human.json').read_text())['meshes'] if m['name'] == 'body')
p = np.array(source['positions']).reshape(-1, 3)
mesh = bpy.data.meshes.new('Mannequin')
mesh.from_pydata(np.c_[p[:, 0], -p[:, 2], p[:, 1]].tolist(), [], np.array(source['indices']).reshape(-1, 3).tolist())
body = bpy.data.objects.new('Mannequin', mesh)
bpy.context.collection.objects.link(body)
bpy.context.view_layer.objects.active = body
body.select_set(True)


def apply(kind, **settings):
    modifier = body.modifiers.new(kind, kind)
    for key, value in settings.items():
        setattr(modifier, key, value)
    bpy.ops.object.modifier_apply(modifier=modifier.name)


# One closed skin: this seals the mouth, eye sockets and nostrils.
apply('REMESH', mode='VOXEL', voxel_size=.0055)
apply('DECIMATE', ratio=min(1, TARGET_TRIS / sum(len(f.vertices) - 2 for f in body.data.polygons)),
      use_symmetry=True, symmetry_axis='X')

body.data.validate(); body.data.update()


def coords():
    out = np.empty(len(body.data.vertices) * 3)
    body.data.vertices.foreach_get('co', out)
    return out.reshape(-1, 3)


edges = np.array([e.vertices[:] for e in body.data.edges])
valence = np.bincount(edges.ravel(), minlength=len(body.data.vertices)).astype(float)


def relax(points, weight, rounds, preserve=False):
    """Masked Laplacian smoothing; preserve=True uses Taubin steps to keep volume."""
    points = points.copy()
    for step in range(rounds * (2 if preserve else 1)):
        total = np.zeros_like(points)
        np.add.at(total, edges[:, 0], points[edges[:, 1]])
        np.add.at(total, edges[:, 1], points[edges[:, 0]])
        factor = (-.53 if step % 2 else .5) if preserve else .5
        points += (total / valence[:, None] - points) * weight[:, None] * factor
    return points


# ----------------------------------------------------------- pose (skinning)
base = coords()


def joint(x, y, z, radius=.06):
    near = base[np.linalg.norm(base - (x, y, z), axis=1) < radius]
    return (near.min(0) + near.max(0)) / 2


J = dict(shoulder=np.array([.172, .0, 1.318]), elbow=joint(.335, -.03, 1.175), wrist=joint(.425, -.17, 1.065, .045),
         hip=np.array([.092, .0, .90]), knee=joint(.146, -.02, .455, .08), ankle=joint(.214, .0, .085, .07))
J['hand'] = J['wrist'] + (J['wrist'] - J['elbow']) * .75
J['foot'] = J['ankle'] * (1, 1, 0) + (0, -.14, .02)
chain = dict(arm=('shoulder', 'elbow', None), forearm=('elbow', 'wrist', 'arm'), hand=('wrist', 'hand', 'forearm'),
             thigh=('hip', 'knee', None), shin=('knee', 'ankle', 'thigh'), foot=('ankle', 'foot', 'shin'))
mirror = np.array([-1, 1, 1])
rig = bpy.data.objects.new('Rig', bpy.data.armatures.new('Rig'))
bpy.context.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode='EDIT')
for name, head, tail in [('hips', (0, .02, .88), (0, .02, 1.0)), ('spine', (0, .02, 1.0), (0, .02, 1.36)),
                         ('neck', (0, .02, 1.36), (0, 0, 1.63))]:
    bone = rig.data.edit_bones.new(name); bone.head, bone.tail = head, tail
for side, sign in (('L', np.ones(3)), ('R', mirror)):
    for name, (a, b, _) in chain.items():
        bone = rig.data.edit_bones.new(name + side); bone.head, bone.tail = J[a] * sign, J[b] * sign
bpy.ops.object.mode_set(mode='OBJECT')
body.select_set(True); rig.select_set(True)
bpy.ops.object.parent_set(type='ARMATURE_AUTO')
weights = {g.name: np.zeros(len(base)) for g in body.vertex_groups}
for v in body.data.vertices:
    for g in v.groups:
        weights[body.vertex_groups[g.group].name][v.index] = g.weight
total = sum(weights.values())
assert (total > .5).mean() > .999, 'automatic skin weights failed'
weights = {k: w / np.maximum(total, 1e-6) for k, w in weights.items()}


def direction(out, forward):
    """Limb direction from degrees away from straight down."""
    v = np.array([math.tan(math.radians(out)), -math.tan(math.radians(forward)), -1])
    return v / np.linalg.norm(v)


pose = dict(arm=direction(27, -1), forearm=direction(19, 9), hand=direction(13, 12),
            thigh=direction(4.2, 0), shin=direction(2.6, -1), foot=None)
posed = np.zeros_like(base)
axes = {}
for side, sign in (('L', np.ones(3)), ('R', mirror)):
    placed = {}
    for name, (a, b, parent) in chain.items():
        old = (J[b] - J[a]) * sign
        new = old if pose[name] is None else pose[name] * sign * np.linalg.norm(old)
        start = J[a] * sign if parent is None else placed[parent]
        R = np.array(Vector(old).rotation_difference(Vector(new)).to_matrix())
        posed += weights[name + side][:, None] * ((base - J[a] * sign) @ R.T + start)
        placed[name] = start + new
        axes[name + side] = (start, start + new)
rigid = weights['hips'] + weights['spine'] + weights['neck']
posed += rigid[:, None] * base
body.modifiers.clear()
body.vertex_groups.clear()
arm = sum(weights[n + s] for n in ('arm', 'forearm', 'hand') for s in 'LR')
leg = sum(weights[n + s] for n in ('thigh', 'shin', 'foot') for s in 'LR')
posed[:, 2] -= posed[:, 2].min()

# ----------------------------------------------------------------- sculpting
x, y, z = posed.T
ones = np.ones(len(posed))
head = smoothstep(1.425, 1.475, z) * (1 - np.clip(arm, 0, 1))
q = relax(posed, ones, 4, preserve=True)
# Abstract shop-mannequin head: project the skull onto an egg, then blend the neck.
centre, radii = np.array([0, -.074, 1.557]), np.array([.075, .097, .1105])
jaw = 1.448 + .055 * smoothstep(-.11, -.02, q[:, 1])
skull = smoothstep(jaw - .012, jaw + .022, q[:, 2]) * (1 - np.clip(arm, 0, 1))
for _ in range(30):                          # relaxing on the egg unfolds the old lips and ears
    q = relax(q, skull, 1)
    ray = q - centre
    narrow = np.c_[1 - .14 * smoothstep(0, -.11, ray[:, 2]), ones, ones]     # slightly narrower jaw
    egg = ray / np.linalg.norm(ray / (radii * narrow), axis=1)[:, None]
    q += skull[:, None] * (centre + egg - q)
q = relax(q, smoothstep(1.40, 1.44, q[:, 2]) * (1 - smoothstep(1.51, 1.55, q[:, 2])), 14)
# Fuller trapezius so the shoulder line slopes from the neck.
q[:, 2] += .014 * np.exp(-((np.abs(q[:, 0]) - .078) / .04) ** 2) * smoothstep(1.30, 1.37, q[:, 2]) * (1 - head)
groin = bump(z, .80, .055) * np.exp(-(x / .06) ** 2)
q = relax(q, np.clip(groin * 1.3, 0, 1), 25)
navel = bump(z, 1.0, .05) * np.exp(-(x / .05) ** 2) * (y < 0)
q = relax(q, np.clip(navel * 1.4, 0, 1), 20)
torso = 1 - np.clip(arm, 0, 1)
bust = smoothstep(1.05, 1.13, z) * (1 - smoothstep(1.30, 1.37, z)) * smoothstep(.03, -.03, y) * torso


def fatten(points, names, amount, along=None):
    """Scale limbs radially around their own bone."""
    out = points.copy()
    for name in names:
        for side in 'LR':
            a, b = axes[name + side]
            d = (b - a) / np.linalg.norm(b - a)
            t = (points - a) @ d
            radial = points - (a + t[:, None] * d)
            u = np.clip(t / np.linalg.norm(b - a), 0, 1)
            k = amount * (np.sin(np.pi * np.clip(u * .85 + .12, 0, 1)) if along is None else along(u))
            out += radial * (weights[name + side] * k)[:, None]
    return out


def shape(points, width, depth, shoulder, chest_rounds):
    """width/depth: {height: scale} profiles for the torso, linearly keyed."""
    out = relax(points, np.clip(bust, 0, 1), chest_rounds)
    zz = out[:, 2]
    sx = np.interp(zz, list(width), list(width.values()))
    sy = np.interp(zz, list(depth), list(depth.values()))
    sway = .02
    lateral = np.clip(torso, 0, 1)
    dx = out[:, 0] * (sx - 1)
    # Legs and arms follow the hip and shoulder width as a whole instead of stretching.
    hip_shift = np.sign(out[:, 0]) * np.minimum(np.abs(out[:, 0]), .092) * (np.interp(.88, list(width), list(width.values())) - 1)
    leg_mix = 1 - smoothstep(.70, .88, zz)
    out[:, 0] += lateral * ((1 - leg_mix) * dx + leg_mix * hip_shift)
    out[:, 1] += lateral * (1 - leg_mix) * (out[:, 1] - sway) * (sy - 1)
    out[:, 0] += np.sign(points[:, 0]) * shoulder * np.clip(arm + (1 - arm) * smoothstep(.06, .19, np.abs(points[:, 0])) * smoothstep(1.16, 1.30, zz) * (1 - head), 0, 1)
    return out


male = fatten(q, ['arm'], .26)
male = fatten(male, ['forearm'], .16)
male = fatten(male, ['thigh'], .05)
male = fatten(male, ['shin'], .10)
male = shape(male,
             {0: 1, .80: .95, .90: .95, .98: 1.01, 1.05: 1.09, 1.12: 1.12, 1.22: 1.13, 1.32: 1.08, 1.37: 1.16, 1.43: 1.16, 1.50: 1.03, 1.7: 1.03},
             {0: 1, .80: .95, .90: .93, 1.0: 1.04, 1.10: 1.10, 1.22: 1.10, 1.32: 1.07, 1.38: 1.12, 1.43: 1.10, 1.50: 1.0, 1.7: 1.0},
             .024, 55)
mx, mz = male[:, 0], male[:, 2]
front = smoothstep(.02, -.05, male[:, 1]) * torso
# Broad, softly modelled chest plates and a faint centre line.
pec = np.exp(-((np.abs(mx) - .080) / .062) ** 2) * np.where(mz < 1.215, bump(mz, 1.215, .038), bump(mz, 1.215, .075))
male[:, 1] -= front * pec * .017
male[:, 1] += front * np.exp(-(mx / .012) ** 2) * smoothstep(1.0, 1.08, mz) * (1 - smoothstep(1.25, 1.31, mz)) * .003

female = shape(fatten(q, ['arm'], .02),
               {0: 1, .80: 1.03, .90: 1.05, .97: 1.02, 1.08: .95, 1.16: .97, 1.25: .98, 1.36: .98, 1.7: .98},
               {0: 1, .80: 1.0, .90: 1.02, 1.08: .97, 1.25: 1.0, 1.7: 1.0},
               -.004, 9)


def finish(points):
    points = relax(points, ones, 3, preserve=True)
    points[:, 2] -= points[:, 2].min()
    return points


male, female = finish(male), finish(female)

# -------------------------------------------------------- bake and export
body.data.vertices.foreach_set('co', male.ravel()); body.data.update()
bvh = BVHTree.FromPolygons([Vector(v) for v in male], [f.vertices[:] for f in body.data.polygons])
rays = []
for i in range(96):                          # Fibonacci hemisphere
    h = (i + .5) / 96; r = math.sqrt(1 - h * h); a = i * 2.399963
    rays.append(Vector((r * math.cos(a), r * math.sin(a), h)))
occlusion = np.empty(len(male))
for v in body.data.vertices:
    turn = Vector((0, 0, 1)).rotation_difference(v.normal)
    origin = v.co + v.normal * .003
    hits = sum(r.z for r in rays if bvh.ray_cast(origin, turn @ r, .35)[0] is not None)
    occlusion[v.index] = 1 - hits / sum(r.z for r in rays)
occlusion = relax(np.c_[occlusion, occlusion, occlusion], ones, 2)[:, 0]
color = body.data.color_attributes.new('Bake', 'FLOAT_COLOR', 'POINT')
color.data.foreach_set('color', np.c_[occlusion, np.clip(arm, 0, 1), np.clip(leg, 0, 1), ones].ravel())
body.data.color_attributes.active_color = color
for polygon in body.data.polygons:
    polygon.use_smooth = True

preview = Path(sys.argv[sys.argv.index('--preview') + 1]) if '--preview' in sys.argv else None
if preview:
    bpy.data.objects.remove(rig)
    scene = bpy.context.scene
    world = scene.world = bpy.data.worlds.new('World'); world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value = (.35, .4, .37, 1)
    sun = bpy.data.objects.new('Sun', bpy.data.lights.new('Sun', 'SUN')); sun.data.energy = 3; sun.rotation_euler = (.8, 0, -.8)
    cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); cam.data.type = 'ORTHO'; cam.data.ortho_scale = 1.75
    for o in (sun, cam): bpy.context.collection.objects.link(o)
    scene.camera = cam; scene.render.engine = 'CYCLES'; scene.cycles.samples = 12
    scene.render.resolution_x, scene.render.resolution_y = 416, 720
    only = sys.argv[-1] if sys.argv[-1] in ('male', 'female') else None
    for label, points in (('male', male), ('female', female)):
        if only and label != only: continue
        body.data.vertices.foreach_set('co', points.ravel()); body.data.update()
        for angle in (0, 40, 90, 180):
            a = math.radians(angle)
            cam.location = (math.sin(a) * 5, -math.cos(a) * 5, .83); cam.rotation_euler = (math.pi / 2, 0, a)
            scene.render.filepath = str(preview / f'{label}_{angle}.png'); bpy.ops.render.render(write_still=True)
    body.data.vertices.foreach_set('co', male.ravel()); body.data.update()
else:
    bpy.data.objects.remove(rig)

body.shape_key_add(name='male')
key = body.shape_key_add(name='female')
key.data.foreach_set('co', female.ravel())
bpy.ops.object.select_all(action='DESELECT')
body.select_set(True); bpy.context.view_layer.objects.active = body
if preview:
    sys.exit()                               # previews never touch the shipped asset
assert not body.data.validate(verbose=True), 'mesh needed repair'
bpy.ops.export_scene.gltf(filepath=str(OUT), export_format='GLB', use_selection=True, export_normals=False,
                          export_texcoords=False, export_materials='NONE', export_morph=True, export_morph_normal=False,
                          export_vertex_color='ACTIVE', export_animations=False, export_skins=False)
print('verts', len(male), 'tris', len(body.data.polygons), 'bytes', OUT.stat().st_size)
print('height', male[:, 2].max(), female[:, 2].max())
