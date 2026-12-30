import assert from 'node:assert/strict';
import fs from 'node:fs';
import { LANDMARKS, landmark, measurementContour, parseMannequin, partAt } from '../body3d.js';

const file = fs.readFileSync(new URL('../assets/mannequin.glb', import.meta.url));
const model = parseMannequin(file.buffer.slice(file.byteOffset, file.byteOffset + file.length));
const count = model.male.length / 3;
assert(count > 5000 && count < 12000, 'mesh stays light enough for phones');
assert(model.index.every(i => i < count));

for (const sex of ['male', 'female']) {
  const positions = model[sex];
  assert(positions.every(Number.isFinite));
  const heights = positions.filter((_, i) => i % 3 === 1);
  const range = heights.reduce(([lo, hi], y) => [Math.min(lo, y), Math.max(hi, y)], [9, -9]);
  assert(Math.abs(range[0]) < .002 && range[1] > 1.6 && range[1] < 1.75, 'figure stands on the floor');

  const girths = {};
  for (const part of Object.keys(LANDMARKS)) {
    const { curve, girth, center, normal } = measurementContour(model, part, sex);
    girths[part] = girth;
    assert(curve.closed && curve.getPoints(160).every(p => [p.x, p.y, p.z].every(Number.isFinite)), `${sex}/${part} is a closed tape`);
    // The tape must lie on the skin: no point of the same limb pokes far through it.
    const ring = curve.getPoints(160), mark = landmark(part, sex);
    for (const p of ring) {
      let nearest = 9;
      for (let i = 0; i < count; i++) nearest = Math.min(nearest, Math.hypot(positions[i*3]-p.x, positions[i*3+1]-p.y, positions[i*3+2]-p.z));
      assert(nearest < .045, `${sex}/${part} tape floats ${nearest.toFixed(3)} m off the body`);
    }
    assert(Math.abs(center.y - mark.y) < .02 && normal.y > .8);
    assert.equal(partAt(center, part === 'arm'), part, `${part} is tappable where its tape sits`);
  }
  // Plausible reference sizes in metres, and the right order.
  const limits = { neck: [.3, .45], chest: [.7, 1.05], waist: [.6, .95], hip: [.85, 1.1], arm: [.22, .38], thigh: [.45, .65] };
  for (const [part, [lo, hi]] of Object.entries(limits)) assert(girths[part] > lo && girths[part] < hi, `${sex}/${part} girth ${girths[part].toFixed(3)}`);
  assert(girths.waist < girths.hip && girths.arm < girths.thigh);
  console.log(sex, Object.fromEntries(Object.entries(girths).map(([k, v]) => [k, `${(v * 100).toFixed(1)} cm`])));
}
assert(landmark('waist', 'female').y > landmark('waist', 'male').y, 'female guide uses the natural waist, male the navel');
console.log('PASS: mannequin mesh and all 12 tape positions.');
