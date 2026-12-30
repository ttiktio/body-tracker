import assert from 'node:assert/strict';
import fs from 'node:fs';
import { EXERCISES, MUSCLE_NAMES, MUSCLE_PART, PARTS } from '../exercises-data.js';
import { Skeleton, parseFigure, poseAt } from '../figure3d.js';

const file = fs.readFileSync(new URL('../assets/figure.glb', import.meta.url));
const figure = parseFigure(file.buffer.slice(file.byteOffset, file.byteOffset + file.length));
const skeleton = new Skeleton(figure), muscles = figure.muscles.filter(m => m !== 'spare');
assert.deepEqual([...muscles].sort(), Object.keys(MUSCLE_NAMES).sort());
muscles.forEach(m => assert(PARTS.some(p => p.id === MUSCLE_PART[m]), m));
assert.equal(new Set(EXERCISES.map(e => e.id)).size, EXERCISES.length);
PARTS.forEach(p => assert(EXERCISES.some(e => e.part === p.id), p.id));

const rest = figure.rest, bone = (a, b) => rest[a].distanceTo(rest[b]);
for (const e of EXERCISES) {
  assert(e.main.length && [...e.main, ...e.helps].every(m => muscles.includes(m)) && !e.main.some(m => e.helps.includes(m)), e.id);
  assert(e.steps.length === 3 && e.avoid.length && e.dose && e.gear, e.id);
  const planted = {};
  for (let i = 0; i <= 20; i++) {
    const pose = poseAt(e, i / 20); skeleton.apply(pose);
    const at = name => skeleton.at[name].position, where = `${e.id} @${i / 20}`;
    // Hands and feet reach what they hold or stand on, and bones keep their length.
    assert(skeleton.miss < .006, `${where}: a limb is ${(skeleton.miss * 100).toFixed(1)} cm short`);
    for (const s of ['L', 'R']) {
      assert(Math.abs(at('thigh' + s).distanceTo(at('shin' + s)) - bone('thigh' + s, 'shin' + s)) < .004, where);
      assert(Math.abs(at('foreA' + s).distanceTo(at('hand' + s)) - bone('foreA' + s, 'hand' + s)) < .004, where);
      const leg = s === 'R' && pose.legR || pose.leg;
      if (leg.ball) { planted[s] ??= at('toe' + s).clone(); assert(at('toe' + s).distanceTo(planted[s]) < .008, `${where}: foot slides`); }
    }
    for (const b of skeleton.bones) assert(b.position.y > .005 && b.quaternion.toArray().every(Number.isFinite), `${where}: ${b.name} below the floor`);
    // A bar lifted past the legs must go around them, not through.
    if (pose.arm.hang) for (const [from, to] of [['thighL', 'shinL'], ['shinL', 'footL']]) {
      const a = at(from), d = at(to).clone().sub(a), { y, z } = skeleton.grips.L;
      const t = Math.min(1, Math.max(0, ((y - a.y) * d.y + (z - a.z) * d.z) / (d.y ** 2 + d.z ** 2)));
      const gap = Math.hypot(a.y + d.y * t - y, a.z + d.z * t - z);
      assert(gap > .045, `${where}: bar runs through the ${from} (${(gap * 100).toFixed(1)} cm from the bone)`);
    }
    // A bar held in both hands stays level.
    if (e.props?.some(p => p.type === 'barbell')) assert(Math.abs(skeleton.grips.L.y - skeleton.grips.R.y) < .004, where);
  }
}
console.log(`PASS: ${EXERCISES.length} exercises in ${PARTS.length} parts, 21 poses each.`);
