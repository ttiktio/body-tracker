const assert = require('node:assert/strict');
const { ticksFromParts, readingFromTicks, MAX_TICKS } = require('../tape.js');

assert.deepEqual(readingFromTicks(ticksFromParts(39, 2)), {
  whole: 39, eighths: 2, decimal: '39.25'
});
assert.equal(readingFromTicks(ticksFromParts(39, 1)).decimal, '39.125');
assert.equal(readingFromTicks(ticksFromParts(39, 7)).decimal, '39.875');
assert.deepEqual(readingFromTicks(ticksFromParts(39, 7) + 1), {
  whole: 40, eighths: 0, decimal: '40'
});
assert.deepEqual(readingFromTicks(ticksFromParts(40, 0) - 1), {
  whole: 39, eighths: 7, decimal: '39.875'
});

for (let ticks = 0; ticks <= MAX_TICKS; ticks++) {
  const reading = readingFromTicks(ticks);
  assert.equal(ticksFromParts(reading.whole, reading.eighths), ticks);
  assert.equal(Number(reading.decimal) * 8, ticks, 'decimal preserves every eighth exactly');
}
assert.equal(readingFromTicks(0).decimal, '0');
assert.equal(readingFromTicks(MAX_TICKS).decimal, '120');
for (const parts of [[-1, 0], [121, 0], [120, 1], [39, 8], [39, -1], [39.2, 0], [NaN, 0], [39, NaN]]) {
  assert.equal(ticksFromParts(...parts), null);
}
for (const ticks of [-1, MAX_TICKS + 1, 0.5, NaN, Infinity]) {
  assert.throws(() => readingFromTicks(ticks), RangeError);
}
console.log('PASS: 39 2/8 = 39.25; exact conversion of all 961 marks, inch carry, and range validation.');
