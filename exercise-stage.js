import * as THREE from './vendor/three.module.js';
import { OrbitControls } from './vendor/OrbitControls.js';
import { createFigureMesh, loadFigure, poseAt } from './figure3d.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const ease = t => t * t * (3 - 2 * t);

const steel = new THREE.MeshStandardMaterial({ color: 0xaab4b6, roughness: .32, metalness: .55 });
const rubber = new THREE.MeshStandardMaterial({ color: 0x2b3236, roughness: .75 });
const pad = new THREE.MeshStandardMaterial({ color: 0x3d4b4b, roughness: .85 });
const matting = new THREE.MeshStandardMaterial({ color: 0x9fc3b4, roughness: .95 });

function part(geometry, material, ...at) {
  const mesh = new THREE.Mesh(geometry, material); mesh.position.set(...at); mesh.castShadow = mesh.receiveShadow = true; return mesh;
}
const rod = (radius, length, material) => part(new THREE.CylinderGeometry(radius, radius, length, 28).rotateZ(Math.PI / 2), material, 0, 0, 0);
function weight(half, plate, width, bar) {   // lies along x
  const group = new THREE.Group(); group.add(rod(bar, half * 2, steel));
  for (const side of [-1, 1]) { const disc = rod(plate, width, rubber); disc.position.x = side * (half - width / 2 - (half > .2 ? .05 : 0)); group.add(disc); }
  return group;
}

// Every prop is built once per exercise, then follows the hands each frame.
function createProp(spec) {
  const group = new THREE.Group(); let follow = () => {};
  const span = (object, a, b) => { object.position.copy(a).add(b).multiplyScalar(.5); object.quaternion.setFromUnitVectors(V(1, 0, 0), b.clone().sub(a).normalize()); };
  if (spec.type === 'barbell') {
    const bar = weight(spec.half || .62, spec.plate || .2, .05, .013); group.add(bar);
    follow = s => span(bar, s.grips.R, s.grips.L);
  } else if (spec.type === 'dumbbells') {
    for (const side of ['L', 'R']) {
      const bell = weight(.105, .048, .055, .014); group.add(bell);
      follow = (previous => s => { previous(s); bell.position.copy(s.grips[side]); bell.quaternion.setFromUnitVectors(V(1, 0, 0), s.gripAxis[side]); })(follow);
    }
  } else if (spec.type === 'dumbbell') {
    const bell = weight(.115, .055, .06, .016); group.add(bell);
    follow = s => { bell.position.copy(s.grips.L).add(s.grips.R).multiplyScalar(.5); 
      // Cupped by one end the weight hangs along the hands; otherwise it lies across them.
      const axis = spec.flat ? s.gripAxis.L : s.grips.L.clone().add(s.grips.R).sub(s.wrists.L).sub(s.wrists.R).normalize();
      bell.quaternion.setFromUnitVectors(V(1, 0, 0), axis);
    };
  } else if (spec.type === 'cable') {
    const bar = rod(.012, spec.bar * 2, steel), line = part(new THREE.CylinderGeometry(.004, .004, 1, 8), rubber, 0, 0, 0), top = V(...spec.from);
    const pulley = rod(.05, .03, rubber); pulley.position.copy(top);
    const beam = part(new THREE.BoxGeometry(.05, .05, .5), steel, top.x, top.y + .07, top.z + .22), post = part(new THREE.BoxGeometry(.07, top.y + .1, .07), steel, top.x, (top.y + .1) / 2, top.z + .48);
    group.add(bar, line, pulley, beam, post);
    follow = s => {
      span(bar, s.grips.R, s.grips.L);
      const d = top.clone().sub(bar.position); line.scale.y = d.length();
      line.position.copy(bar.position).addScaledVector(d, .5); line.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
    };
  } else if (spec.type === 'highbar') {
    const [x, y, z] = spec.at, bar = rod(.015, 1.3, steel); bar.position.set(x, y, z); group.add(bar);
    for (const side of [-1, 1]) group.add(part(new THREE.CylinderGeometry(.022, .022, y + .04, 16), steel, x + side * .65, (y + .04) / 2, z));
  } else if (spec.type === 'box') {
    const [w, h, d] = spec.size, [x, y, z] = spec.at; group.add(part(new THREE.BoxGeometry(w, h, d), pad, x, y, z));
    const inset = Math.min(w, d) * .22;
    for (const i of [-1, 1]) for (const j of [-1, 1]) group.add(part(new THREE.BoxGeometry(.035, y - h / 2, .035), steel, x + i * (w / 2 - inset), (y - h / 2) / 2, z + j * (d / 2 - inset)));
  } else if (spec.type === 'mat') group.add(part(new THREE.BoxGeometry(spec.size[0], .008, spec.size[1]), matting, spec.at[0], -.004, spec.at[2]));
  return { group, follow };
}

export async function createStage(canvas, { onFrame, onPick, onTurn, onLost } = {}) {
  const figure = await loadFigure();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(26, 1, .1, 30);
  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = controls.enableZoom = false; controls.enableDamping = !reduced.matches; controls.dampingFactor = .09;
  controls.minPolarAngle = Math.PI * .2; controls.maxPolarAngle = Math.PI * .52; canvas.style.touchAction = 'pan-y';
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8fa59a, 1.55));
  const sun = new THREE.DirectionalLight(0xfff6ea, 1.5); sun.position.set(-1.2, 4, 1.6); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); sun.shadow.normalBias = .006; sun.shadow.bias = -.0004; sun.shadow.radius = 5;
  Object.assign(sun.shadow.camera, { left: -1.5, right: 1.5, top: 1.5, bottom: -1.5, near: .5, far: 7 }); scene.add(sun);
  const lamp = new THREE.DirectionalLight(0xffffff, 1.15); lamp.position.set(-1.2, .8, 1); camera.add(lamp, lamp.target); lamp.target.position.set(0, 0, -3); scene.add(camera);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.ShadowMaterial({ color: 0x17352b, opacity: .2 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -.001; floor.receiveShadow = true; scene.add(floor);
  const body = createFigureMesh(figure); scene.add(body.mesh, ...body.skeleton.bones);

  let move = null, props = [], bounds = new THREE.Sphere(V(0, .85, 0), 1);
  let clock = 0, playing = !reduced.matches, speed = 1, frame = 0, last = 0, visible = false, disposed = false, tween = null;

  // One rep: a -> pause -> b -> pause. The effort is quicker than the return.
  function timing() {
    if (move.hold) return { ab: 2.2, top: .1, ba: 2.2, rest: .1 };
    if (move.swing) return { ab: 1.3, top: .15, ba: 1.3, rest: .15 };
    return move.lift === 'ab' ? { ab: 1.3, top: .45, ba: 2, rest: .3 } : { ab: 2, top: .3, ba: 1.3, rest: .35 };
  }
  const length = () => Object.values(timing()).reduce((a, b) => a + b);
  function at(time) {
    const { ab, top, ba, rest } = timing(); let s = time % (ab + top + ba + rest);
    if (s < ab) return { t: ease(s / ab), leg: 'ab' }; s -= ab;
    if (s < top) return { t: 1, leg: 'ab' }; s -= top;
    if (s < ba) return { t: 1 - ease(s / ba), leg: 'ba' };
    return { t: 0, leg: 'ba' };
  }
  function pose(t) { body.skeleton.apply(poseAt(move, t)); props.forEach(p => p.follow(body.skeleton)); }

  const spot = () => { const s = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target)); return { target: controls.target.clone(), theta: s.theta, phi: s.phi, radius: s.radius }; };
  function place(p) { controls.target.copy(p.target); camera.position.setFromSphericalCoords(p.radius, p.phi, p.theta).add(p.target); camera.lookAt(p.target); }
  function goal(degrees, tilt = 8) {
    const half = THREE.MathUtils.degToRad(camera.fov / 2), narrow = Math.atan(Math.tan(half) * Math.min(1, camera.aspect));
    return { target: bounds.center.clone(), theta: THREE.MathUtils.degToRad(degrees), phi: THREE.MathUtils.degToRad(90 - tilt), radius: bounds.radius / Math.sin(narrow) };
  }
  let aim = { view: 0, tilt: 8 };
  function look(view, tilt = move?.tilt ?? 8, instant) {
    aim = { view, tilt }; const to = goal(view, tilt);
    if (instant || reduced.matches || !visible) { tween = null; place(to); }
    else { const f = spot(); f.theta = to.theta + Math.atan2(Math.sin(f.theta - to.theta), Math.cos(f.theta - to.theta)); tween = { from: f, to, start: performance.now() }; }
    wake();
  }
  // Frame everything the exercise reaches, so the camera never crops a rep.
  function measure() {
    const box = new THREE.Box3();
    for (const t of [0, .5, 1]) {
      pose(t);
      for (const bone of body.skeleton.bones) box.expandByPoint(bone.position);
      const s = body.skeleton; box.expandByPoint(V(0, .11, 0).applyQuaternion(s.at.head.quaternion).add(s.at.head.position).add(V(0, .05, 0)));
      for (const side of ['L', 'R']) {
        box.expandByPoint(s.grips[side]);
        const bar = move.props?.find(p => p.type === 'barbell');
        if (bar) for (const up of [-1, 1]) box.expandByPoint(V((side === 'L' ? 1 : -1) * (bar.half || .62) * .85, s.grips[side].y + up * (bar.plate || .2) * .9, s.grips[side].z));
      }
    }
    box.min.y = Math.min(box.min.y, 0);
    box.getBoundingSphere(bounds); bounds.radius = Math.max(.66, bounds.radius * .97 + .03);
  }

  function draw(now) {
    frame = 0; if (disposed || !visible || document.hidden || renderer.getContext().isContextLost()) return;
    const delta = Math.min(.05, Math.max(0, now - last) / 1000); last = now;
    let busy = playing;
    if (playing) clock = (clock + delta * speed) % length();
    if (move) { const { t, leg } = at(clock); pose(t); onFrame?.({ progress: clock / length(), effort: leg === move.lift }); }
    if (tween) {
      const k = 1 - (1 - Math.min(1, Math.max(0, now - tween.start) / 650)) ** 3, { from, to } = tween, mix = key => from[key] + (to[key] - from[key]) * k;
      place({ target: from.target.clone().lerp(to.target, k), theta: mix('theta'), phi: mix('phi'), radius: mix('radius') });
      if (k === 1) tween = null; busy = true;
    } else if (controls.update()) busy = true;
    renderer.render(scene, camera);
    if (busy) wake();
  }
  function wake() { if (!frame && visible && !disposed && !document.hidden) { if (performance.now() - last > 100) last = performance.now(); frame = requestAnimationFrame(draw); } }
  function resize() {
    const { width, height } = canvas.getBoundingClientRect(); if (!width || !height) return;
    renderer.setSize(width, height, false); camera.aspect = width / height; camera.updateProjectionMatrix();
    const now = spot(), to = goal(0); tween = null; place({ ...now, target: to.target, radius: to.radius }); wake();
  }

  const raycaster = new THREE.Raycaster(); let press = null;
  controls.addEventListener('start', () => { tween = null; }); controls.addEventListener('change', wake);
  canvas.addEventListener('pointerdown', e => { press = [e.clientX, e.clientY]; });
  canvas.addEventListener('pointermove', e => { if (press && Math.hypot(e.clientX - press[0], e.clientY - press[1]) > 7) { press = null; onTurn?.(); } });
  canvas.addEventListener('pointercancel', () => { press = null; });
  canvas.addEventListener('pointerup', e => {
    if (!press) return; press = null;
    const r = canvas.getBoundingClientRect();
    raycaster.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), camera);
    body.mesh.computeBoundingSphere();
    const hit = raycaster.intersectObject(body.mesh)[0]; onPick?.(hit ? body.muscleAt(hit) : null);
  });
  canvas.addEventListener('keydown', e => {
    const step = { ArrowLeft: -30, ArrowRight: 30 }[e.key]; if (!step) return;
    e.preventDefault(); look(THREE.MathUtils.radToDeg((tween?.to || spot()).theta) + step); onTurn?.();
  });
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); onLost?.(); });
  document.addEventListener('visibilitychange', wake);
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(entries => { visible = entries.at(-1).isIntersecting; wake(); }).observe(canvas);

  const api = {
    show(exercise, instant) {
      for (const p of props) { scene.remove(p.group); p.group.traverse(n => n.geometry?.dispose()); }
      move = exercise; clock = 0; props = (exercise.props || []).map(createProp); props.forEach(p => scene.add(p.group));
      body.setHands(exercise.hands || 'grip'); body.setChosen(null);
      body.setHeat(Object.fromEntries([...exercise.helps.map(m => [m, .5]), ...exercise.main.map(m => [m, 1])]));
      measure(); pose(0); look(exercise.view, exercise.tilt ?? 8, instant);
    },
    look, choose(name) { body.setChosen(name); wake(); },
    play(on) { playing = on; last = performance.now(); wake(); }, get playing() { return playing; },
    setSpeed(value) { speed = value; },
    seek(progress) { clock = Math.min(.9999, progress) * length(); wake(); },
    // For tools/check-exercises: still frame plus the numbers worth asserting.
    inspect(t) {
      pose(t); visible = true; renderer.render(scene, camera); body.mesh.skeleton.update();
      let low = 9; const p = V(), position = body.mesh.geometry.attributes.position;
      for (let i = 0; i < position.count; i += 3) { body.mesh.getVertexPosition(i, p); low = Math.min(low, p.y); }
      const s = body.skeleton; return { miss: s.miss, low, elbow: s.at.foreAL.position.toArray(), knee: s.at.shinL.position.toArray(), grip: s.grips.L.toArray(), head: s.at.head.position.toArray(), wristGap: s.wrists.L.distanceTo(s.wrists.R) };
    }
  };
  resize();
  return api;
}
