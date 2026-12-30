import * as THREE from './vendor/three.module.js';
import { OrbitControls } from './vendor/OrbitControls.js';

// Tape positions on the mannequin, in metres (y up, the figure faces +z).
// x < 0 is the viewer's left from the front, matching the anatomy illustration.
// Heights follow the girth profile of assets/mannequin.glb. The guide never
// infers a user's shape from their readings.
export const LANDMARKS = {
  neck: { y: 1.432, normal: [0, 1, .22], reach: .1, z: .03 },
  chest: { y: 1.225 },
  waist: { y: 1.02, female: { y: 1.1 } },
  hip: { y: .885 },
  arm: { x: -.236, y: 1.205, z: -.006, normal: [.42, .907, 0], limb: true, female: { x: -.217 } },
  thigh: { x: -.105, y: .725, z: .02, side: -1 }
};

export function landmark(part, sex) {
  const { female, ...mark } = LANDMARKS[part] || LANDMARKS.waist;
  return { x: 0, z: .06, normal: [0, 1, 0], reach: .3, ...mark, ...(sex === 'female' ? female : null) };
}

// Reads the single mesh written by tools/build-mannequin.py. This is not a
// general glTF loader: one primitive, one morph target, tightly packed buffers.
export function parseMannequin(buffer) {
  const view = new DataView(buffer);
  if (view.getUint32(0, true) !== 0x46546c67) throw new Error('Not a GLB file');
  const jsonLength = view.getUint32(12, true);
  const gltf = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, jsonLength)));
  const start = 28 + jsonLength;
  const read = index => {
    const accessor = gltf.accessors[index], source = gltf.bufferViews[accessor.bufferView];
    const Type = { 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }[accessor.componentType];
    const size = { SCALAR: 1, VEC3: 3, VEC4: 4 }[accessor.type];
    if (!Type || !size || source.byteStride) throw new Error('Unexpected mannequin layout');
    const offset = start + (source.byteOffset || 0) + (accessor.byteOffset || 0);
    return new Type(buffer.slice(offset, offset + accessor.count * size * Type.BYTES_PER_ELEMENT));
  };
  const primitive = gltf.meshes[0].primitives[0];
  const male = read(primitive.attributes.POSITION), offsets = read(primitive.targets[0].POSITION);
  const packed = read(primitive.attributes.COLOR_0), count = male.length / 3;
  const occlusion = new Float32Array(count), arm = new Float32Array(count);
  for (let i = 0; i < count; i++) { occlusion[i] = packed[i * 4] / 65535; arm[i] = packed[i * 4 + 1] / 65535; }
  return { male, female: male.map((value, i) => value + offsets[i]), occlusion, arm, index: read(primitive.indices) };
}

function convexHull(points) {
  points.sort((a, b) => a.x - b.x || a.y - b.y);
  const cross = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  const half = list => {
    const out = [];
    for (const p of list) {
      while (out.length >= 2 && cross(out.at(-2), out.at(-1), p) <= 0) out.pop();
      out.push(p);
    }
    return out.slice(0, -1);
  };
  return half(points).concat(half([...points].reverse()));
}

// Cut the body surface with the measuring plane and stretch a closed tape
// around the cut, the way a real tape bridges hollows. Limb and torso cuts
// are kept apart by the arm mask baked into the mesh.
export function measurementContour(model, part, sex = 'male', padding = .004) {
  const mark = landmark(part, sex), positions = model[sex === 'female' ? 'female' : 'male'];
  const center = new THREE.Vector3(mark.x, mark.y, mark.z);
  const normal = new THREE.Vector3(...mark.normal).normalize();
  const u = new THREE.Vector3(1, 0, 0).projectOnPlane(normal).normalize();
  const v = new THREE.Vector3().crossVectors(normal, u).normalize();
  const points = [], a = new THREE.Vector3(), b = new THREE.Vector3();
  const reach = mark.limb ? .085 : mark.reach;
  for (let i = 0; i < model.index.length; i += 3) {
    for (let edge = 0; edge < 3; edge++) {
      const ia = model.index[i + edge], ib = model.index[i + (edge + 1) % 3];
      if (mark.limb ? model.arm[ia] < .5 : model.arm[ia] > .5) continue;
      a.fromArray(positions, ia * 3).sub(center); b.fromArray(positions, ib * 3).sub(center);
      const da = a.dot(normal), db = b.dot(normal);
      if (da * db >= 0) continue;
      a.lerp(b, da / (da - db));
      if (a.length() > reach || (mark.side && (a.x + center.x) * mark.side < 0)) continue;
      points.push(new THREE.Vector2(a.dot(u), a.dot(v)));
    }
  }
  const hull = convexHull(points);
  if (hull.length < 5) throw new Error(`Missing cross-section: ${part}`);
  // Resample evenly, then round the hull's corners off a little.
  const lengths = hull.map((p, i) => p.distanceTo(hull[(i + 1) % hull.length]));
  const girth = lengths.reduce((sum, value) => sum + value, 0), steps = 96;
  let ring = [], segment = 0, passed = 0;
  for (let i = 0; i < steps; i++) {
    const at = girth * i / steps;
    while (passed + lengths[segment] < at) passed += lengths[segment++];
    ring.push(hull[segment].clone().lerp(hull[(segment + 1) % hull.length], (at - passed) / lengths[segment]));
  }
  for (let pass = 0; pass < 3; pass++) {
    ring = ring.map((p, i) => p.clone().multiplyScalar(2).add(ring[(i + 1) % steps]).add(ring[(i + steps - 1) % steps]).multiplyScalar(.25));
  }
  const tape = ring.map((p, i) => {
    const along = ring[(i + 1) % steps].clone().sub(ring[(i + steps - 1) % steps]).normalize();
    const out = p.clone().add(new THREE.Vector2(along.y, -along.x).multiplyScalar(padding));
    return center.clone().addScaledVector(u, out.x).addScaledVector(v, out.y);
  });
  const middle = tape.reduce((sum, p) => sum.add(p), new THREE.Vector3()).multiplyScalar(1 / steps);
  return { curve: new THREE.CatmullRomCurve3(tape, true, 'centripetal'), normal, center: middle, girth };
}

// Which measurement a tapped point on the body belongs to.
export function partAt(point, onArm) {
  if (onArm) return 'arm';
  if (point.y > 1.375) return 'neck';
  if (point.y > 1.14) return 'chest';
  if (point.y > .955) return 'waist';
  return point.y > .8 ? 'hip' : 'thigh';
}

const BODY_CENTER = new THREE.Vector3(0, .845, .03);
const easeOut = t => 1 - (1 - t) ** 3;

export async function createBodyGuide(canvas, { onSelect, onError, onView, callout, part = 'waist', sex = 'male' } = {}) {
  const response = await fetch(new URL('./assets/mannequin.glb', import.meta.url));
  if (!response.ok) throw new Error('Mannequin download failed');
  const model = parseMannequin(await response.arrayBuffer());

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, .05, 30);
  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = false;
  controls.enableZoom = false;             // zoom has buttons; the wheel keeps scrolling the page
  controls.enableDamping = !reducedMotion.matches;
  controls.dampingFactor = .09;
  controls.rotateSpeed = .7;
  controls.minPolarAngle = Math.PI * .3;
  controls.maxPolarAngle = Math.PI * .6;
  canvas.style.touchAction = 'pan-y';      // sideways drag rotates, vertical drag scrolls

  scene.add(new THREE.HemisphereLight(0xffffff, 0x9fb3a6, 1.75));
  // The key light travels with the camera so the tape side is never in the dark.
  const key = new THREE.DirectionalLight(0xfff6ea, 1.9); key.position.set(-1.6, 1.5, 1.5);
  const rim = new THREE.DirectionalLight(0xd7f2ea, .8); rim.position.set(2.2, .6, -1.2);
  camera.add(key, key.target, rim, rim.target);
  key.target.position.set(0, 0, -3); rim.target.position.set(0, 0, -3);
  scene.add(camera);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(model.male), 3));
  geometry.setAttribute('occlusion', new THREE.BufferAttribute(model.occlusion, 1));
  geometry.setAttribute('armMask', new THREE.BufferAttribute(model.arm, 1));
  geometry.setIndex(new THREE.BufferAttribute(model.index, 1));
  const top = { value: 0 };                // 1 adds the sports top
  const bodyMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .72 });
  bodyMaterial.onBeforeCompile = shader => {
    shader.uniforms.sportsTop = top;
    shader.vertexShader = 'attribute float occlusion;\nattribute float armMask;\nvarying float vOcclusion;\nvarying float vArm;\nvarying vec3 vRest;\n'
      + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvOcclusion = occlusion; vArm = armMask; vRest = position;');
    shader.fragmentShader = 'uniform float sportsTop;\nvarying float vOcclusion;\nvarying float vArm;\nvarying vec3 vRest;\n'
      + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        // Fitted shorts and top drawn per pixel, so their hems stay crisp.
        float px = fwidth(vRest.y) + 1e-5;
        float torso = 1.0 - smoothstep(0.42, 0.5, vArm);
        float shorts = smoothstep(0.655 - px, 0.655 + px, vRest.y) * (1.0 - smoothstep(0.965 - px, 0.965 + px, vRest.y)) * torso;
        float neckline = 1.258 - 0.010 * (1.0 - smoothstep(0.0, 0.07, abs(vRest.x)));
        float bra = smoothstep(1.150 - px, 1.150 + px, vRest.y) * (1.0 - smoothstep(neckline - px, neckline + px, vRest.y)) * torso * sportsTop;
        vec3 skin = vec3(0.735, 0.775, 0.735);
        vec3 cloth = vec3(0.115, 0.130, 0.145);
        diffuseColor.rgb = mix(skin, cloth, max(shorts, bra)) * mix(0.42, 1.0, vOcclusion);`);
  };
  const body = new THREE.Mesh(geometry, bodyMaterial);
  scene.add(body);

  // Soft contact shadow, painted once.
  const paint = document.createElement('canvas'); paint.width = paint.height = 128;
  const ink = paint.getContext('2d'), blob = ink.createRadialGradient(64, 64, 4, 64, 64, 62);
  blob.addColorStop(0, 'rgba(28,58,46,.42)'); blob.addColorStop(.55, 'rgba(28,58,46,.16)'); blob.addColorStop(1, 'rgba(28,58,46,0)');
  ink.fillStyle = blob; ink.fillRect(0, 0, 128, 128);
  const shadowTexture = new THREE.CanvasTexture(paint);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(.95, .7), new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.set(0, -.002, .04); scene.add(shadow);

  const tapeMaterial = new THREE.MeshStandardMaterial({ color: 0x0b8f78, emissive: 0x0b8f78, emissiveIntensity: .45, roughness: .5, side: THREE.DoubleSide });
  const tickMaterial = new THREE.LineBasicMaterial({ color: 0xf2fff9 });
  let tape = null, ticks = null, contour = null;
  let view = 'front', frame = 0, visible = false, disposed = false, zoom = 1, tween = null, morph = sex === 'female' ? 1 : 0, morphTween = null;
  const anchor = new THREE.Vector3(), scratch = new THREE.Vector3();

  function setMorph(value) {
    morph = value; top.value = value > .5 ? 1 : 0;
    const position = geometry.attributes.position;
    for (let i = 0; i < position.array.length; i++) position.array[i] = model.male[i] + (model.female[i] - model.male[i]) * value;
    position.needsUpdate = true;
    geometry.computeVertexNormals(); geometry.computeBoundingSphere();
  }
  function drawTape() {
    for (const old of [tape, ticks]) if (old) { scene.remove(old); old.geometry.dispose(); }
    contour = measurementContour(model, part, sex);
    const { curve, normal } = contour, steps = 192, half = part === 'neck' || part === 'arm' ? .0085 : .011;
    const positions = [], indices = [], marks = [];
    for (let i = 0; i <= steps; i++) {
      const p = curve.getPointAt(i / steps % 1);
      positions.push(...p.clone().addScaledVector(normal, half), ...p.clone().addScaledVector(normal, -half));
      if (i < steps) { const n = i * 2; indices.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); }
      if (i % 4 === 0 && i < steps) {
        const lifted = p.clone().add(p.clone().sub(contour.center).setLength(.0008));
        marks.push(...lifted.clone().addScaledVector(normal, half), ...lifted.addScaledVector(normal, i % 16 === 0 ? -half * .35 : half * .3));
      }
    }
    const band = new THREE.BufferGeometry();
    band.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); band.setIndex(indices); band.computeVertexNormals();
    tape = new THREE.Mesh(band, tapeMaterial); scene.add(tape);
    const lines = new THREE.BufferGeometry(); lines.setAttribute('position', new THREE.Float32BufferAttribute(marks, 3));
    ticks = new THREE.LineSegments(lines, tickMaterial); scene.add(ticks);
  }

  // ---- camera: orbit around the body, closing in on the tape as zoom grows
  function goal(theta, phi) {
    const target = BODY_CENTER.clone().lerp(contour.center, Math.min(1, (zoom - 1) * 1.6));
    // Fit 1.86 m of height, or the .98 m arm span on narrow stages.
    const fit = Math.max(1.86, .98 / camera.aspect) / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    return { target, theta, phi, radius: fit / zoom };
  }
  const here = () => {
    const s = new THREE.Spherical().setFromVector3(scratch.copy(camera.position).sub(controls.target));
    return { target: controls.target.clone(), theta: s.theta, phi: s.phi, radius: s.radius };
  };
  function place(pose) {
    controls.target.copy(pose.target);
    camera.position.setFromSphericalCoords(pose.radius, pose.phi, pose.theta).add(pose.target);
    camera.lookAt(pose.target);
  }
  function moveTo(theta, phi, duration = 600) {
    const to = goal(theta, phi);
    if (reducedMotion.matches || !visible) { tween = null; place(to); }
    else {
      const from = here();
      from.theta = to.theta + Math.atan2(Math.sin(from.theta - to.theta), Math.cos(from.theta - to.theta));
      tween = { from, to, start: performance.now(), duration };
    }
    invalidate();
  }
  // The side view looks from the side of the measured limb, so nothing hides its tape.
  const viewAngle = () => view === 'back' ? Math.PI : view === 'side' ? (contour.center.x < -.05 ? -1 : 1) * Math.PI / 2 : 0;
  const turned = () => { view = null; onView?.(null); };
  // Zoom or landmark changed: keep the viewing angle, including one still being animated to.
  const reframe = () => { const at = tween?.to || here(); moveTo(at.theta, at.phi, 450); };

  function placeCallout() {
    if (!callout) return;
    // Label the tape's outermost screen edge on the landmark's own side.
    const { width, height } = canvas.getBoundingClientRect();
    const limbSide = part === 'arm' || part === 'thigh';
    const facing = Math.cos(here().theta);
    const left = limbSide && facing >= 0;
    let edge = null;
    for (let i = 0; i < 48; i++) {
      anchor.copy(contour.curve.getPoint(i / 48)).project(camera);
      if (!edge || (left ? anchor.x < edge.x : anchor.x > edge.x)) edge = { x: anchor.x, y: anchor.y };
    }
    const x = (edge.x + 1) / 2 * width, y = (1 - edge.y) / 2 * height;
    const lead = Math.max(14, Math.min(46, (left ? x : width - x) - callout.offsetWidth - 10));
    callout.classList.toggle('callout-left', left);
    callout.style.setProperty('--lead', `${lead}px`);
    callout.style.transform = `translate(${x + (left ? -lead : lead)}px, ${y}px) translate(${left ? '-100%' : '0'}, -50%)`;
  }

  function render(time) {
    frame = 0;
    if (disposed || !visible || document.hidden || renderer.getContext().isContextLost()) return;
    let busy = false;
    if (morphTween) {
      const t = Math.min(1, Math.max(0, time - morphTween.start) / 450);
      setMorph(morphTween.from + (morphTween.to - morphTween.from) * easeOut(t));
      if (t === 1) morphTween = null; else busy = true;
    }
    if (tween) {
      const t = Math.min(1, Math.max(0, time - tween.start) / tween.duration), k = easeOut(t), { from, to } = tween;
      const mix = name => from[name] + (to[name] - from[name]) * k;
      place({ target: from.target.clone().lerp(to.target, k), theta: mix('theta'), phi: mix('phi'), radius: mix('radius') });
      if (t === 1) tween = null; else busy = true;
    } else if (controls.update()) busy = true;
    renderer.render(scene, camera);
    placeCallout();
    if (busy) invalidate();
  }
  function invalidate() { if (!frame && visible && !disposed && !document.hidden) frame = requestAnimationFrame(render); }

  function resize() {
    const { width, height } = canvas.getBoundingClientRect();
    if (width < 1 || height < 1) return;
    const at = tween?.to || here();
    renderer.setSize(width, height, false);
    camera.aspect = width / height; camera.updateProjectionMatrix();
    tween = null; place(goal(at.theta, at.phi)); invalidate();
  }

  // ---- input
  const raycaster = new THREE.Raycaster();
  let press = null;
  const listeners = new AbortController(), listen = { signal: listeners.signal };
  controls.addEventListener('start', () => { if (tween) { place(tween.to); tween = null; } });
  controls.addEventListener('change', invalidate);
  canvas.addEventListener('pointerdown', event => { press = { x: event.clientX, y: event.clientY }; }, listen);
  canvas.addEventListener('pointermove', event => {
    if (press && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 7) { press = null; turned(); }
  }, listen);
  canvas.addEventListener('pointercancel', () => { press = null; }, listen);
  canvas.addEventListener('pointerup', event => {
    if (!press) return;
    press = null;
    const rect = canvas.getBoundingClientRect();
    raycaster.setFromCamera(new THREE.Vector2((event.clientX - rect.left) / rect.width * 2 - 1, 1 - (event.clientY - rect.top) / rect.height * 2), camera);
    const hit = raycaster.intersectObject(body)[0];
    if (hit) onSelect?.(partAt(hit.point, model.arm[hit.face.a] > .5));
  }, listen);
  canvas.addEventListener('keydown', event => {
    const turn = { ArrowLeft: -Math.PI / 8, ArrowRight: Math.PI / 8 }[event.key];
    if (!turn && event.key !== 'Home') return;
    event.preventDefault();
    if (event.key === 'Home') { onView?.('front'); return api.setView('front'); }
    const at = tween?.to || here();
    turned(); moveTo(at.theta + turn, at.phi, 250);
  }, listen);
  canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); onError?.(); }, listen);
  document.addEventListener('visibilitychange', invalidate, listen);
  const sizes = new ResizeObserver(resize); sizes.observe(canvas);
  const sight = new IntersectionObserver(entries => { visible = entries.at(-1).isIntersecting; if (visible) { resize(); invalidate(); } });
  sight.observe(canvas);

  const api = {
    setPart(value) {
      const next = LANDMARKS[value] ? value : 'waist';
      if (next === part) return;
      part = next; drawTape();
      if (view === 'side') api.setView('side'); else reframe();
    },
    setSex(value) {
      const next = value === 'female' ? 'female' : 'male';
      if (next === sex) return;
      sex = next; drawTape(); reframe();
      const to = sex === 'female' ? 1 : 0;
      if (reducedMotion.matches || !visible) { morphTween = null; setMorph(to); }
      else morphTween = { from: morph, to, start: performance.now() };
      invalidate();
    },
    setZoom(value) { if (value !== zoom) { zoom = value; reframe(); } },
    setView(value) { view = value; moveTo(viewAngle(), Math.PI * .485); },
    refresh() { invalidate(); },
    destroy() {
      disposed = true; cancelAnimationFrame(frame); listeners.abort(); sizes.disconnect(); sight.disconnect(); controls.dispose();
      scene.traverse(node => { node.geometry?.dispose(); node.material?.dispose(); });
      shadowTexture.dispose(); renderer.dispose();
    }
  };
  setMorph(morph); drawTape();
  place(goal(0, Math.PI * .485));
  resize();
  return api;
}
