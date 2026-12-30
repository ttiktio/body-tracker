import * as THREE from './vendor/three.module.js';

// Loads assets/figure.glb (see tools/build-figure.py) and poses it. A pose is
// plain data: where the pelvis is, how the spine bends, and where hands and
// feet are. Two-bone IK then finds elbows and knees, so planted hands and feet
// stay planted and limb lengths never change.
//
// Axes: x = the figure's left, y = up, z = front, metres. Limbs are written for
// the left side and mirrored to the right unless a pose gives armR / legR.

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const from = a => V(a[0], a[1], a[2]);
const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);
const rad = THREE.MathUtils.degToRad;
const turn = (axis, degrees) => new THREE.Quaternion().setFromAxisAngle(axis, rad(degrees));

export function parseFigure(buffer) {
  const view = new DataView(buffer);
  if (view.getUint32(0, true) !== 0x46546c67) throw new Error('Not a GLB file');
  const length = view.getUint32(12, true);
  const gltf = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, length)));
  const read = i => {
    const a = gltf.accessors[i], offset = 28 + length + gltf.bufferViews[a.bufferView].byteOffset;
    const Type = { 5121: Uint8Array, 5123: Uint16Array, 5126: Float32Array }[a.componentType];
    const size = { SCALAR: 1, VEC3: 3, VEC4: 4, MAT4: 16 }[a.type];
    return new Type(buffer.slice(offset, offset + a.count * size * Type.BYTES_PER_ELEMENT));
  };
  const { primitives: [primitive], extras } = gltf.meshes[0], at = primitive.attributes;
  const open = read(at.POSITION), offsets = read(primitive.targets[0].POSITION);
  return {
    open, grip: open.map((v, i) => v + offsets[i]), index: read(primitive.indices),
    joints: read(at.JOINTS_0), weights: read(at.WEIGHTS_0), fields: [0, 1, 2, 3, 4].map(i => read(at[`_MUSCLE${i}`])),
    muscles: extras.muscles, hands: extras.hands,
    rest: Object.fromEntries(gltf.skins[0].joints.map(n => [gltf.nodes[n].name, from(gltf.nodes[n].translation)]))
  };
}

// Rotation taking the frame (direction d0, hint h0) onto (d, h).
function align(d0, h0, d, h) {
  const frame = (a, b) => {
    const y = a.clone().normalize(), x = b.clone().addScaledVector(y, -b.dot(y)).normalize();
    return new THREE.Matrix4().makeBasis(x, y, V().crossVectors(x, y));
  };
  return new THREE.Quaternion().setFromRotationMatrix(frame(d, h).multiply(frame(d0, h0).transpose()));
}

function twoBone(root, target, pole, a, b) {
  const to = target.clone().sub(root), wanted = to.length();
  const reach = THREE.MathUtils.clamp(wanted, Math.abs(a - b) + .002, (a + b) * .9995);
  const dir = to.normalize(), side = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
  const along = (a * a - b * b + reach * reach) / (2 * reach), off = Math.sqrt(Math.max(0, a * a - along * along));
  const mid = root.clone().addScaledVector(dir, along).addScaledVector(side, off);
  return { mid, end: root.clone().addScaledVector(dir, reach), miss: Math.abs(wanted - reach) };
}

// Blend two poses: numbers and points linearly, directions along the arc.
export function mixPose(a, b, t) {
  if (a?.bow || b?.bow) {                  // curve a straight path, e.g. a bar passing the face
    const { bow, ...rest } = a, out = mixPose(rest, b && { ...b, bow: undefined }, t), key = out.grip ? 'grip' : 'wrist';
    out[key] = out[key].map((v, i) => v + (bow || b.bow)[i] * Math.sin(Math.PI * t));
    return out;
  }
  if (typeof a === 'number') return a + ((b ?? a) - a) * t;
  if (Array.isArray(a)) return a.map((v, i) => mixPose(v, b?.[i], t));
  if (a && typeof a === 'object') {
    const out = {};
    for (const key of new Set([...Object.keys(a), ...Object.keys(b || {})])) {
      let p = a[key], q = b?.[key];
      if (p === undefined && q === undefined) continue;
      // An angle left out means 0; anything else left out is shared by both poses.
      if (typeof (p ?? q) === 'number') { p ??= 0; q ??= 0; } else { p ??= q; q ??= p; }
      if (['up', 'fore', 'palm', 'hd', 'pole', 'dir'].includes(key)) {
        const u = from(p).normalize(), w = from(q).normalize();
        out[key] = V().copy(u).applyQuaternion(new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(u, w), t)).toArray();
      } else out[key] = mixPose(p, q, t);
    }
    return out;
  }
  return a;
}
// Pose of a rep at t = 0..1, through the optional halfway pose `mid`.
export function poseAt(move, t) {
  if (!move.mid) return mixPose(move.a, move.b, t);
  return t < .5 ? mixPose(move.a, move.mid, t * 2) : mixPose(move.mid, move.b, t * 2 - 1);
}
const flip = value => Array.isArray(value) ? [-value[0], value[1], value[2]] : value;
const mirrored = limb => Object.fromEntries(Object.entries(limb).map(([k, v]) => [k, k === 'yaw' || k === 'roll' ? -v : flip(v)]));

export const STAND = {
  pelvis: [0, 0, 0], pitch: 0, flex: 0, twist: 0, neck: 0,
  arm: { up: [.28, -.96, -.02], fore: [.16, -.96, .2], pole: [.3, 0, -1] },
  leg: { ball: [.142, .022, .085], pitch: 0, yaw: 8, pole: [.12, 0, 1] }
};

export class Skeleton {
  constructor(figure) {
    this.rest = figure.rest; this.hands = figure.hands;
    this.names = Object.keys(figure.rest);
    this.bones = this.names.map(name => { const bone = new THREE.Bone(); bone.name = name; bone.position.copy(figure.rest[name]); return bone; });
    this.at = Object.fromEntries(this.bones.map(b => [b.name, b]));
    this.grips = { L: V(), R: V() }; this.gripAxis = { L: V(1, 0, 0), R: V(1, 0, 0) }; this.wrists = { L: V(), R: V() };
    this.miss = 0;
  }
  put(name, position, rotation) { this.at[name].position.copy(position); this.at[name].quaternion.copy(rotation); }
  // Child joint position when its parent sits at `position` with `rotation`.
  carry(parent, child, position, rotation) { return this.rest[child].clone().sub(this.rest[parent]).applyQuaternion(rotation).add(position); }

  apply(input) {
    const pose = { ...STAND, ...input }, r = this.rest;
    this.miss = 0;
    const pelvisQ = turn(Y, pose.yaw || 0).multiply(turn(X, pose.pitch)).multiply(turn(Z, pose.roll || 0));
    const pelvis = r.pelvis.clone().add(from(pose.pelvis || [0, 0, 0]));
    if (pose.pin) {                        // upper back rests on something: hang the pelvis from it
      const q = pelvisQ.clone().multiply(turn(X, pose.flex * .5));
      pelvis.copy(from(pose.pin)).sub(this.carry('spine', 'chest', this.carry('pelvis', 'spine', V(), pelvisQ), q));
    }
    this.put('pelvis', pelvis, pelvisQ);
    const spine = this.carry('pelvis', 'spine', pelvis, pelvisQ);
    const spineQ = pelvisQ.clone().multiply(turn(Y, pose.twist * .4)).multiply(turn(X, pose.flex * .5));
    this.put('spine', spine, spineQ);
    const chest = this.carry('spine', 'chest', spine, spineQ);
    const chestQ = spineQ.clone().multiply(turn(Y, pose.twist * .6)).multiply(turn(X, pose.flex * .5));
    this.put('chest', chest, chestQ);
    const neck = this.carry('chest', 'neck', chest, chestQ), neckQ = chestQ.clone().multiply(turn(X, pose.neck * .5));
    this.put('neck', neck, neckQ);
    this.put('head', this.carry('neck', 'head', neck, neckQ), neckQ.clone().multiply(turn(X, pose.neck * .5)));
    this.chestQ = chestQ; this.chestAt = chest;
    this.arm('L', 1, pose.arm, chest, chestQ, pose);
    this.arm('R', -1, pose.armR || mirrored(pose.arm), chest, chestQ, pose);
    this.leg('L', 1, pose.leg, pelvis, pelvisQ);
    this.leg('R', -1, pose.legR || mirrored(pose.leg), pelvis, pelvisQ);
    this.bones.forEach(bone => bone.updateMatrixWorld(true));
  }

  arm(S, sign, spec, chest, chestQ, pose) {
    const r = this.rest, n = name => name + S, hand = this.hands[S];
    const shoulder0 = r[n('armA')], elbow0 = r[n('foreA')], wrist0 = r[n('hand')];
    const a = shoulder0.distanceTo(elbow0), b = elbow0.distanceTo(wrist0);
    const upper0 = elbow0.clone().sub(shoulder0).normalize(), fore0 = wrist0.clone().sub(elbow0).normalize();
    const along0 = from(hand.along), palm0 = from(hand.palm), grip0 = from(hand.centre).sub(wrist0);
    const clavicle = this.carry('chest', n('clav'), chest, chestQ);
    const local = spec.frame === 'chest' ? chestQ : new THREE.Quaternion();
    const pole = (spec.pole ? from(spec.pole) : V(sign * .3, 0, -1)).applyQuaternion(local);
    const palm = spec.palm && from(spec.palm).applyQuaternion(local);
    let lift = 0, clavQ, shoulder, upper, fore, handQ, elbow, wrist;
    let handDir = null;
    for (let pass = 0; pass < 5; pass++) {
      // The shoulder blade takes over part of a high reach, as in a real shoulder.
      clavQ = chestQ.clone().multiply(turn(Z, sign * (lift + (pose.shrug || 0)))).multiply(turn(Y, -sign * (pose.protract || 0)));
      shoulder = this.carry(n('clav'), n('armA'), clavicle, clavQ);
      if (spec.up) {
        upper = from(spec.up).normalize().applyQuaternion(local); fore = from(spec.fore).normalize().applyQuaternion(local);
        elbow = shoulder.clone().addScaledVector(upper, a); wrist = elbow.clone().addScaledVector(fore, b);
      } else {
        const target = from(spec.wrist || spec.grip);
        if (spec.frame === 'chest') target.sub(r.chest).applyQuaternion(chestQ).add(chest);
        if (spec.hang) {                   // straight arms: the load hangs as low as the arms allow
          const reach = (a + b) * .985 + grip0.length() * .93;
          target.y = shoulder.y - Math.sqrt(Math.max(.01, reach ** 2 - (target.x - shoulder.x) ** 2 - (target.z - shoulder.z) ** 2));
        }
        if (spec.grip) {
          const dir = spec.hd ? from(spec.hd) : handDir || target.clone().sub(shoulder).normalize();
          handQ = align(along0, palm0, dir, palm || pole.clone().negate());
          target.sub(grip0.clone().applyQuaternion(handQ));
        }
        const ik = twoBone(shoulder, target, pole, a, b);
        elbow = ik.mid; wrist = ik.end; if (pass === 4) this.miss = Math.max(this.miss, ik.miss);
        upper = elbow.clone().sub(shoulder).normalize(); fore = wrist.clone().sub(elbow).normalize();
      }
      handDir = fore;
      const height = upper.clone().applyQuaternion(chestQ.clone().invert()).y;
      lift = 30 * THREE.MathUtils.smoothstep(height, -.35, .95);
    }
    const bend = V().crossVectors(upper, fore);
    const hinge = bend.length() > .12 ? bend : V().crossVectors(upper, pole.clone().negate());
    const swing = align(upper0, V().crossVectors(upper0, Z), upper, hinge);
    const relaxed = new THREE.Quaternion().setFromUnitVectors(upper0.clone().applyQuaternion(clavQ), upper).multiply(clavQ);
    this.put(n('clav'), clavicle, clavQ);
    this.put(n('armA'), shoulder, relaxed.clone().slerp(swing, .5));
    this.put(n('armB'), shoulder, swing);
    const foreQ = align(fore0, V().crossVectors(fore0, Z), fore, hinge);
    const dir = spec.hd ? from(spec.hd).normalize() : fore;
    handQ = spec.palm ? align(along0, palm0, dir, palm) : foreQ;
    const turned = spec.palm ? align(fore0, palm0, fore, palm) : foreQ;
    this.put(n('foreA'), elbow, foreQ);
    this.put(n('foreB'), elbow, foreQ.clone().slerp(turned, .6));
    this.put(n('hand'), wrist, handQ);
    this.wrists[S].copy(wrist);
    this.grips[S].copy(grip0).applyQuaternion(handQ).add(wrist);
    this.gripAxis[S].crossVectors(along0, palm0).applyQuaternion(handQ).normalize();
  }

  leg(S, sign, spec, pelvis, pelvisQ) {
    const r = this.rest, n = name => name + S;
    const hip0 = r[n('thigh')], knee0 = r[n('shin')], ankle0 = r[n('foot')], ball0 = r[n('toe')];
    const hip = this.carry('pelvis', n('thigh'), pelvis, pelvisQ), a = hip0.distanceTo(knee0), b = knee0.distanceTo(ankle0);
    const thigh0 = knee0.clone().sub(hip0), shin0 = ankle0.clone().sub(knee0);
    const footQ = turn(Y, spec.yaw || 0).multiply(turn(X, spec.pitch || 0));
    const free = spec.ankle || spec.dir;
    const ankle = spec.ankle ? from(spec.ankle) : spec.dir ? from(spec.dir).setLength((a + b) * .996).add(hip) : ankle0.clone().sub(ball0).applyQuaternion(footQ).add(from(spec.ball));
    const pole = spec.pole ? from(spec.pole) : V(sign * .1, 0, 1);
    const ik = twoBone(hip, ankle, pole, a, b);
    this.miss = Math.max(this.miss, ik.miss);
    const thigh = ik.mid.clone().sub(hip), shin = ik.end.clone().sub(ik.mid);
    const hinge = V().crossVectors(thigh, pole), back = Z.clone();
    const shinQ = align(shin0, V().crossVectors(shin0, back), shin, V().crossVectors(shin, pole).normalize());
    this.put(n('thigh'), hip, align(thigh0, V().crossVectors(thigh0, back), thigh, hinge));
    this.put(n('shin'), ik.mid, shinQ);
    const foot = free ? shinQ.clone().multiply(turn(X, spec.point || 0)) : footQ;
    this.put(n('foot'), ik.end, foot);
    const toe = this.carry(n('foot'), n('toe'), ik.end, foot);
    // Toes stay flat on the floor when only the heel lifts.
    const bend = free ? 0 : Math.min(Math.max(spec.pitch || 0, 0), 62);
    this.put(n('toe'), toe, foot.clone().multiply(turn(X, -bend)));
  }
}

const MUSCLE_GLSL = [0, 1, 2, 3, 4];
export async function loadFigure() {
  const response = await fetch(new URL('./assets/figure.glb', import.meta.url));
  if (!response.ok) throw new Error('Figure download failed');
  return parseFigure(await response.arrayBuffer());
}

export function createFigureMesh(figure) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(figure.open), 3));
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(figure.joints, 4));
  geometry.setAttribute('skinWeight', new THREE.BufferAttribute(figure.weights, 4, true));
  figure.fields.forEach((field, i) => geometry.setAttribute(`muscle${i}`, new THREE.BufferAttribute(field, 4, true)));
  geometry.setIndex(new THREE.BufferAttribute(figure.index, 1));
  const heat = { value: new Float32Array(20) }, chosen = { value: -1 };
  const material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .62 });
  material.onBeforeCompile = shader => {
    shader.uniforms.heat = heat; shader.uniforms.chosen = chosen;
    shader.vertexShader = MUSCLE_GLSL.map(i => `attribute vec4 muscle${i};\nvarying vec4 vMuscle${i};\n`).join('') + 'varying vec3 vRest;\n'
      + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n${MUSCLE_GLSL.map(i => `vMuscle${i} = muscle${i};`).join(' ')} vRest = position;`);
    shader.fragmentShader = 'uniform float heat[20];\nuniform float chosen;\nvarying vec3 vRest;\n' + MUSCLE_GLSL.map(i => `varying vec4 vMuscle${i};\n`).join('')
      + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        float field[20];
        ${MUSCLE_GLSL.map(i => [0, 1, 2, 3].map(c => `field[${i * 4 + c}] = vMuscle${i}[${c}];`).join(' ')).join('\n        ')}
        float inside = 0.0, main = 0.0, second = 0.0, picked = 0.0;
        for (int i = 0; i < 20; i++) {
          float w = max(fwidth(field[i]), 0.004);
          float m = smoothstep(0.5 - w, 0.5 + w, field[i]);
          inside = max(inside, m);
          main = max(main, m * smoothstep(0.55, 1.0, heat[i]));
          second = max(second, m * smoothstep(0.0, 0.5, heat[i]));
          if (abs(float(i) - chosen) < 0.5) picked = m;
        }
        // Fitted shorts only where no working muscle needs to show.
        float py = fwidth(vRest.y) + 1e-5;
        float shorts = smoothstep(0.765 - py, 0.765 + py, vRest.y) * (1.0 - smoothstep(0.965 - py, 0.965 + py, vRest.y)) * step(abs(vRest.x), 0.245);
        vec3 tone = mix(vec3(0.60, 0.64, 0.62), vec3(0.70, 0.735, 0.71), inside);
        tone = mix(tone, vec3(0.20, 0.225, 0.24), shorts);
        tone = mix(tone, vec3(0.93, 0.50, 0.16), second * 0.88);
        tone = mix(tone, vec3(0.80, 0.055, 0.045), main);
        tone = mix(tone, vec3(0.05, 0.50, 0.42), picked * 0.75);
        diffuseColor.rgb = tone;`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(0.30, 0.02, 0.01) * main + vec3(0.12, 0.05, 0.0) * second * (1.0 - main);');
  };
  const skeleton = new Skeleton(figure);
  const mesh = new THREE.SkinnedMesh(geometry, material);
  mesh.frustumCulled = false; mesh.castShadow = true;
  const bones = new THREE.Skeleton(skeleton.bones, skeleton.names.map(name => new THREE.Matrix4().makeTranslation(...figure.rest[name].clone().negate().toArray())));
  mesh.bind(bones, new THREE.Matrix4());
  let shape = null;
  const setHands = name => {
    if (shape === name) return; shape = name;
    geometry.attributes.position.array.set(figure[name]); geometry.attributes.position.needsUpdate = true; geometry.computeVertexNormals();
  };
  setHands('open');
  return {
    mesh, skeleton, setHands,
    setHeat(levels) { figure.muscles.forEach((name, i) => { heat.value[i] = levels[name] || 0; }); },
    setChosen(name) { chosen.value = figure.muscles.indexOf(name); },
    // Which muscle covers a raycast hit.
    muscleAt(hit) {
      const { a, b, c } = hit.face; let best = null, top = 118;
      figure.muscles.forEach((name, i) => {
        const field = figure.fields[i >> 2], value = [a, b, c].reduce((sum, v) => sum + field[v * 4 + (i & 3)], 0) / 3;
        if (value > top) { top = value; best = name; }
      });
      return best;
    }
  };
}
