"""Build the jointed muscle figure for the exercise guide with Blender.

Usage:  pip install bpy numpy
        python tools/build-figure.py
Reads assets/mannequin.glb (run build-mannequin.py first), writes assets/figure.glb.

The male mannequin gets muscle relief, automatic skin weights for a 25-joint
skeleton, gripping hands, and one signed "muscle field" per muscle group:
bytes above 128 are inside the muscle, so the app can draw crisp highlights.
Axes are the app's: x = subject's left, y = up, z = front, in metres.
"""
import json, math, struct
from pathlib import Path
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'assets' / 'figure.glb'
TARGET_TRIS = 30000
MUSCLES = ['chest', 'frontDelt', 'sideDelt', 'rearDelt', 'biceps', 'triceps', 'forearm', 'traps', 'midBack', 'lats',
           'lowerBack', 'abs', 'obliques', 'glutes', 'quads', 'hamstrings', 'calves', 'adductors', 'shin', 'spare']

# Joint centres of the mannequin's left side, from the pose in build-mannequin.py.
SHOULDER, ELBOW, WRIST, KNUCKLE = map(np.array, ([.196, 1.327, 0], [.294, 1.135, -.003], [.358, .948, .026], [.391, .804, .057]))
HIP, KNEE, ANKLE, BALL, TOE = map(np.array, ([.087, .909, .0], [.121, .453, .0], [.138, .083, -.007], [.142, .022, .085], [.146, .015, .150]))
PALM = np.array([-.873, -.192, -.448])
CENTRE = {'pelvis': ([0, .93, .02], [0, 1.03, .02]), 'spine': ([0, 1.03, .02], [0, 1.17, .02]), 'chest': ([0, 1.17, .02], [0, 1.39, .01]),
          'neck': ([0, 1.39, .02], [0, 1.47, .035]), 'head': ([0, 1.47, .035], [0, 1.65, .06])}
SIDE = {'clav': (np.array([.03, 1.345, .02]), SHOULDER), 'arm': (SHOULDER, ELBOW), 'fore': (ELBOW, WRIST), 'hand': (WRIST, KNUCKLE),
        'thigh': (HIP, KNEE), 'shin': (KNEE, ANKLE), 'foot': (ANKLE, BALL), 'toe': (BALL, TOE)}
MIRROR = np.array([-1, 1, 1])


def smoothstep(a, b, x):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# ------------------------------------------------------------ mesh in, denser
bpy.ops.wm.read_factory_settings(use_empty=True)
blob = (ROOT / 'assets/mannequin.glb').read_bytes()
size = struct.unpack('<I', blob[12:16])[0]
gltf, data = json.loads(blob[20:20 + size]), blob[28 + size:]


def accessor(i):
    a = gltf['accessors'][i]; v = gltf['bufferViews'][a['bufferView']]
    kind, width = {5126: '<f4', 5123: '<u2'}[a['componentType']], {'VEC3': 3, 'SCALAR': 1}[a['type']]
    return np.frombuffer(data, kind, a['count'] * width, v.get('byteOffset', 0)).reshape(-1, width)


primitive = gltf['meshes'][0]['primitives'][0]
mesh = bpy.data.meshes.new('Figure')
mesh.from_pydata(accessor(primitive['attributes']['POSITION']).tolist(), [], accessor(primitive['indices']).reshape(-1, 3).tolist())
body = bpy.data.objects.new('Figure', mesh)
bpy.context.collection.objects.link(body)
bpy.context.view_layer.objects.active = body


def apply(kind, **settings):
    m = body.modifiers.new(kind, kind)
    for k, v in settings.items():
        setattr(m, k, v)
    bpy.ops.object.modifier_apply(modifier=m.name)


apply('SUBSURF', levels=1)
apply('TRIANGULATE')
# Spend the triangles on muscled areas; hands, feet and head get by with fewer.
plain = body.vertex_groups.new(name='plain')
for v in body.data.vertices:
    y = v.co.y
    simple = y > 1.46 or y < .075
    plain.add([v.index], 1.0 if simple else .7, 'REPLACE')
apply('DECIMATE', ratio=TARGET_TRIS / len(body.data.polygons), use_symmetry=True, symmetry_axis='X', vertex_group='plain', vertex_group_factor=1.0)
body.vertex_groups.clear()
apply('TRIANGULATE')
body.data.validate()
count = len(body.data.vertices)
rest = np.empty(count * 3); body.data.vertices.foreach_get('co', rest); rest = rest.reshape(-1, 3)
faces = np.array([f.vertices[:] for f in body.data.polygons])
edges = np.array([e.vertices[:] for e in body.data.edges])
valence = np.bincount(edges.ravel(), minlength=count).astype(float)


def normals_of(points):
    n = np.zeros_like(points)
    a, b, c = (points[faces[:, i]] for i in range(3))
    f = np.cross(b - a, c - a)
    for i in range(3):
        np.add.at(n, faces[:, i], f)
    return n / np.maximum(np.linalg.norm(n, axis=1), 1e-12)[:, None]


def relax(values, rounds, weight=.5):
    values = values.copy()
    for _ in range(rounds):
        total = np.zeros_like(values)
        np.add.at(total, edges[:, 0], values[edges[:, 1]]); np.add.at(total, edges[:, 1], values[edges[:, 0]])
        values += (total / valence.reshape(-1, *[1] * (values.ndim - 1)) - values) * weight
    return values


# ----------------------------------------------------------- muscle strokes
bvh = BVHTree.FromPolygons([Vector(p) for p in rest], faces.tolist())


def cast(origin, direction):
    hit = bvh.ray_cast(Vector(origin), Vector(direction).normalized())
    return None if hit[0] is None else (np.array(hit[0]), np.array(hit[1]))


def front(x, y): return cast((x, y, 1), (0, 0, -1))
def back(x, y): return cast((x, y, -1), (0, 0, 1))
def around(angle, y):                        # torso, degrees from front towards the side
    a = math.radians(angle); return cast((.03 * math.sin(a), y, .055), (math.sin(a), 0, math.cos(a)))


def limb(a, b):
    axis = (b - a) / np.linalg.norm(b - a)
    fwd = np.array([0, 0, 1.]) - axis * axis[2]; fwd /= np.linalg.norm(fwd)
    out = np.cross(axis, fwd); out *= np.sign(out[0])
    def surface(angle, u):
        t = math.radians(angle)
        return cast(a + (b - a) * u, fwd * math.cos(t) + out * math.sin(t))
    return surface


arm, fore, thigh, shin = limb(SHOULDER, ELBOW), limb(ELBOW, WRIST), limb(HIP, KNEE), limb(KNEE, ANKLE)
# (muscle, surface, relief in mm, [(coordinate, coordinate, radius in m), ...])
STROKES = [
    ('chest', front, 8, [(.138, 1.292, .022), (.08, 1.315, .030), (.024, 1.322, .024)]),
    ('chest', front, 8, [(.140, 1.280, .022), (.085, 1.268, .040), (.026, 1.272, .030)]),
    ('chest', front, 8, [(.138, 1.268, .020), (.092, 1.225, .036), (.030, 1.222, .028)]),
    ('frontDelt', arm, 6, [(20, -.02, .030), (28, .2, .034), (55, .50, .014)]),
    ('sideDelt', arm, 7, [(90, -.02, .034), (90, .22, .036), (82, .56, .012)]),
    ('rearDelt', arm, 6, [(158, .02, .030), (150, .2, .032), (112, .50, .013)]),
    ('biceps', arm, 8, [(8, .40, .016), (2, .66, .028), (4, .97, .013)]),
    ('triceps', arm, 7, [(140, .36, .018), (138, .60, .026), (165, .86, .013)]),
    ('triceps', arm, 6, [(200, .32, .016), (196, .58, .024), (180, .92, .012)]),
    ('forearm', fore, 5, [(62, -.04, .017), (60, .25, .024), (45, .72, .011)]),
    ('forearm', fore, 5, [(-40, .06, .017), (-35, .28, .024), (-10, .74, .011)]),
    ('forearm', fore, 4, [(150, .08, .017), (150, .30, .024), (140, .74, .011)]),
    ('traps', back, 5, [(.012, 1.435, .022), (.055, 1.385, .026), (.135, 1.362, .018)]),
    ('traps', front, 3, [(.058, 1.408, .014), (.115, 1.383, .014)]),
    ('midBack', back, 4, [(.022, 1.345, .030), (.085, 1.315, .028)]),
    ('midBack', back, 4, [(.022, 1.290, .032), (.082, 1.268, .026)]),
    ('midBack', back, 4, [(.022, 1.245, .022), (.018, 1.165, .012)]),
    ('lats', back, 6, [(.138, 1.262, .020), (.105, 1.200, .036), (.052, 1.095, .024)]),
    ('lats', back, 6, [(.128, 1.225, .026), (.112, 1.150, .030), (.072, 1.070, .018)]),
    ('lats', back, 5, [(.075, 1.205, .026), (.060, 1.130, .026)]),
    ('lowerBack', back, 5, [(.026, 1.120, .015), (.030, 1.050, .024), (.028, .975, .018)]),
    ('abs', front, 5, [(.030, 1.150, .025)]), ('abs', front, 5, [(.032, 1.098, .026)]), ('abs', front, 5, [(.033, 1.046, .026)]),
    ('abs', front, 3, [(.032, .990, .025), (.024, .900, .019)]),
    ('obliques', around, 4, [(52, 1.150, .020), (62, 1.090, .028), (60, 1.020, .030), (48, .965, .018)]),
    ('glutes', back, 7, [(.098, .945, .038), (.080, .885, .056), (.074, .850, .042)]),
    ('glutes', around, 3, [(112, .975, .024), (108, .935, .030)]),
    ('quads', thigh, 7, [(10, .12, .024), (8, .42, .042), (4, .84, .019)]),
    ('quads', thigh, 6, [(66, .18, .032), (62, .50, .044), (42, .87, .021)]),
    ('quads', thigh, 6, [(-46, .48, .022), (-44, .76, .032), (-32, .91, .018)]),
    ('hamstrings', thigh, 6, [(158, .24, .026), (152, .55, .032), (138, .93, .015)]),
    ('hamstrings', thigh, 6, [(204, .24, .026), (206, .55, .032), (222, .93, .015)]),
    ('adductors', thigh, 3, [(-62, .24, .024), (-78, .42, .030), (-80, .60, .016)]),
    ('calves', shin, 7, [(150, .08, .018), (148, .27, .034), (165, .54, .015)]),
    ('calves', shin, 7, [(210, .08, .018), (212, .29, .036), (198, .56, .015)]),
    ('calves', shin, 2, [(180, .60, .016), (180, .80, .010)]),
    ('shin', shin, 3, [(22, .10, .014), (24, .32, .020), (12, .72, .010)]),
]

normal = normals_of(rest)
fields = np.full((count, len(MUSCLES)), -1.0)
relief = np.zeros(count)
stroke_field = np.full((count, len(STROKES)), -1.0)
for s, (name, surface, height, keys) in enumerate(STROKES):
    samples = []
    for k in range(max(1, len(keys) - 1)):
        a, b = np.array(keys[k], float), np.array(keys[min(k + 1, len(keys) - 1)], float)
        for t in np.linspace(0, 1, 10):
            q = a + (b - a) * t; hit = surface(q[0], q[1])
            assert hit is not None, (name, q)
            samples.append((*hit, q[2]))
    for sign in (np.ones(3), MIRROR):
        for point, facing, radius in samples:
            d = np.linalg.norm(rest - point * sign, axis=1)
            value = 1 - d / radius
            value[(normal @ (facing * sign)) < .1] = -1
            stroke_field[:, s] = np.maximum(stroke_field[:, s], np.clip(value, -1, 1))
for s, (name, _, height, _) in enumerate(STROKES):
    m = MUSCLES.index(name)
    fields[:, m] = np.maximum(fields[:, m], stroke_field[:, s])
    relief = np.maximum(relief, np.sqrt(np.clip(stroke_field[:, s], 0, 1)) * height / 1000)
# Neighbouring groups share a border instead of overlapping.
split = np.empty_like(fields)
for m in range(len(MUSCLES)):
    split[:, m] = np.minimum(fields[:, m], (fields[:, m] - np.delete(fields, m, 1).max(1)) * 1.2 - .02)
fields = relax(split, 1)
shaped = rest + normal * (relax(relief, 2) - .0006)[:, None]

# ------------------------------------------------------------ skin weights
body.data.vertices.foreach_set('co', shaped.ravel()); body.data.update()
rig = bpy.data.objects.new('Rig', bpy.data.armatures.new('Rig'))
bpy.context.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode='EDIT')
bones = dict(CENTRE)
for name, (a, b) in SIDE.items():
    bones[name + 'L'], bones[name + 'R'] = (a, b), (a * MIRROR, b * MIRROR)
for name, (a, b) in bones.items():
    bone = rig.data.edit_bones.new(name); bone.head, bone.tail = a, b
bpy.ops.object.mode_set(mode='OBJECT')
body.select_set(True); rig.select_set(True)
bpy.ops.object.parent_set(type='ARMATURE_AUTO')
heat = {g.name: np.zeros(count) for g in body.vertex_groups}
for v in body.data.vertices:
    for g in v.groups:
        heat[body.vertex_groups[g.group].name][v.index] = g.weight
assert (sum(heat.values()) > .3).mean() > .999, 'automatic weights failed'

# Upper arm and forearm are split in two so a turning palm twists the limb gradually.
joints, columns = [], []
for name, (a, b) in bones.items():
    weight, a, b = heat[name], np.array(a, float), np.array(b, float)
    if name[:-1] in ('arm', 'fore'):
        u = (shaped - a) @ (b - a) / ((b - a) @ (b - a))
        k = smoothstep(.25, .75, u)
        joints += [(name[:-1] + 'A' + name[-1], a), (name[:-1] + 'B' + name[-1], a)]; columns += [weight * (1 - k), weight * k]
    else:
        joints.append((name, a)); columns.append(weight)
W = relax(np.array(columns).T, 2)
order = np.argsort(-W, 1)[:, :4]
top = np.take_along_axis(W, order, 1); top /= top.sum(1, keepdims=True)
quant = np.round(top * 255).astype(int); quant[:, 0] += 255 - quant.sum(1)

# ------------------------------------------------------------ gripping hands
grip = shaped.copy()
grips = {}
for side, sign in (('L', np.ones(3)), ('R', MIRROR)):
    origin, along = WRIST * sign, (KNUCKLE - WRIST) * sign
    along = along / np.linalg.norm(along)
    palm = PALM * sign; palm = palm - along * (palm @ along); palm /= np.linalg.norm(palm)
    wide = np.cross(along, palm)
    if wide[2] < 0: wide = -wide             # points to the thumb
    hand = W[:, [j for j, _ in joints].index('hand' + side)] > .5
    local = np.c_[(shaped - origin) @ along, (shaped - origin) @ palm, (shaped - origin) @ wide]
    s, n, w = local.T
    flat = hand & (s > .05) & (s < .09)
    n_mid, w_mid = np.median(n[flat]), np.median(w[flat])
    knuckle, radius = .074, .024
    centre = n_mid + .012 + radius
    thumb = smoothstep(.026, .046, w - w_mid) * (s < .125)
    n1 = n + thumb * .030; w1 = w - thumb * (w - w_mid - .030) * .75
    turn = np.clip((s - knuckle) / (radius + .004), 0, 4.6); reach = centre - (n_mid + (n1 - n_mid) * .85)
    curled = np.where(s > knuckle, 1, 0) * (1 - thumb)
    s2 = np.where(curled > .5, knuckle + reach * np.sin(turn), s)
    n2 = np.where(curled > .5, centre - reach * np.cos(turn), n1)
    w2 = np.where(curled > .5, w_mid + (w1 - w_mid) * .88, w1)
    new = origin + s2[:, None] * along + n2[:, None] * palm + w2[:, None] * wide
    grip[hand] = new[hand]
    grips[side] = dict(centre=(origin + knuckle * along + centre * palm + w_mid * wide).round(4).tolist(), along=along.round(4).tolist(), palm=palm.round(4).tolist())

# ----------------------------------------------------------------- export
parts, views, accessors = [], [], []


def push(array, component, kind, target, normalized=False):
    raw = array.tobytes(); raw += b'\0' * (-len(raw) % 4)
    views.append(dict(buffer=0, byteOffset=sum(map(len, parts)), byteLength=len(raw), target=target)); parts.append(raw)
    entry = dict(bufferView=len(views) - 1, componentType=component, count=len(array), type=kind)
    if normalized: entry['normalized'] = True
    if kind == 'VEC3': entry.update(min=array.min(0).tolist(), max=array.max(0).tolist())
    accessors.append(entry); return len(accessors) - 1


encoded = np.round(np.clip(fields * .5 + .5, 0, 1) * 255).astype(np.uint8)
attributes = dict(POSITION=push(shaped.astype('<f4'), 5126, 'VEC3', 34962), JOINTS_0=push(order.astype(np.uint8), 5121, 'VEC4', 34962),
                  WEIGHTS_0=push(quant.astype(np.uint8), 5121, 'VEC4', 34962, True))
for i in range(5):
    attributes[f'_MUSCLE{i}'] = push(np.ascontiguousarray(encoded[:, i * 4:i * 4 + 4]), 5121, 'VEC4', 34962, True)
target = push((grip - shaped).astype('<f4'), 5126, 'VEC3', 34962)
index = push(faces.astype('<u2').ravel(), 5123, 'SCALAR', 34963)
inverse = np.tile(np.eye(4), (len(joints), 1, 1)); inverse[:, 3, :3] = [-p for _, p in joints]
bind = push(inverse.astype('<f4').reshape(-1, 16), 5126, 'MAT4', None); del views[-1]['target']
document = dict(asset=dict(version='2.0', generator='tools/build-figure.py'), scene=0, scenes=[dict(nodes=[0] + list(range(1, len(joints) + 1)))],
                nodes=[dict(name='Figure', mesh=0, skin=0)] + [dict(name=n, translation=[round(float(v), 4) for v in p]) for n, p in joints],
                skins=[dict(joints=list(range(1, len(joints) + 1)), inverseBindMatrices=bind)],
                meshes=[dict(name='Figure', primitives=[dict(attributes=attributes, indices=index, targets=[dict(POSITION=target)])],
                             extras=dict(targetNames=['grip'], muscles=MUSCLES, hands=grips))],
                accessors=accessors, bufferViews=views, buffers=[dict(byteLength=sum(map(len, parts)))])
text = json.dumps(document, separators=(',', ':')).encode(); text += b' ' * (-len(text) % 4)
binary = b''.join(parts)
OUT.write_bytes(struct.pack('<4sII', b'glTF', 2, 28 + len(text) + len(binary)) + struct.pack('<I4s', len(text), b'JSON') + text
                + struct.pack('<I4s', len(binary), b'BIN\0') + binary)
print('verts', count, 'tris', len(faces), 'joints', len(joints), 'bytes', OUT.stat().st_size, grips)
print({m: int((encoded[:, i] > 128).sum()) for i, m in enumerate(MUSCLES)})
