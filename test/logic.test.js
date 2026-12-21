const test = require('node:test');
const assert = require('node:assert');
const { shuffle, fmt, wheelStop, wheelAt, step, toCsv } = require('../logic.js');

test('shuffle returns a permutation without mutating input', () => {
  const input = ['a', 'b', 'c', 'd', 'e'];
  for (let i = 0; i < 50; i++) {
    const out = shuffle(input);
    assert.deepStrictEqual([...out].sort(), input);
  }
  assert.deepStrictEqual(input, ['a', 'b', 'c', 'd', 'e']);
  assert.deepStrictEqual(shuffle([]), []);
});

test('fmt formats countdown and overtime', () => {
  assert.strictEqual(fmt(90), '1:30');
  assert.strictEqual(fmt(5), '0:05');
  assert.strictEqual(fmt(0), '0:00');
  assert.strictEqual(fmt(-0.4), '0:00');
  assert.strictEqual(fmt(-12), '-0:12');
  assert.strictEqual(fmt(-75), '-1:15');
});

test('wheelStop puts the chosen slice center under the pointer', () => {
  for (const [index, count] of [[0, 1], [0, 2], [1, 2], [0, 5], [4, 5], [7, 8]]) {
    const deg = wheelStop(index, count);
    const center = ((index + 0.5) * 360) / count;
    assert.ok(Math.abs(((center + deg) % 360 + 360) % 360) < 1e-9 || Math.abs((center + deg) % 360 - 360) < 1e-9, `${index}/${count}`);
    assert.ok(deg >= 4 * 360 && deg < 5 * 360);
  }
});

test('wheelAt reads back the slice wheelStop landed on, even off-center', () => {
  for (const [index, count] of [[0, 1], [0, 2], [1, 2], [3, 5], [7, 8]]) {
    const slice = 360 / count;
    for (const jitter of [-0.3 * slice, 0, 0.3 * slice]) assert.strictEqual(wheelAt(wheelStop(index, count) + jitter, count), index, `${index}/${count}`);
  }
  assert.strictEqual(wheelAt(0, 4), 0);
  assert.strictEqual(wheelAt(-10, 4), 0);
  assert.strictEqual(wheelAt(10, 4), 3);
});

test('step moves, skips and finishes, and is a no-op going back from the first speaker', () => {
  const order = ['a', 'b', 'c'];
  assert.deepStrictEqual(step(order, 0, 1), { order, idx: 1 });
  const back = step(order, 0, -1);
  assert.ok(back.order === order && back.idx === 0); // same refs: go() treats this as "nothing changed"
  assert.deepStrictEqual(step(order, 2, 1), { order, idx: 3 }); // past the last = done
  assert.deepStrictEqual(step(order, 2, 'skip'), { order: ['a', 'b'], idx: 2 }); // skipping the last = done
  assert.deepStrictEqual(step(order, 0, 'skip'), { order: ['b', 'c'], idx: 0 });
  assert.deepStrictEqual(step(['a'], 0, 'skip'), { order: [], idx: 0 });
  assert.deepStrictEqual(order, ['a', 'b', 'c']);
});

test('toCsv writes a header and one row per person, quoting commas and quotes', () => {
  const csv = toCsv([{ at: '2026-12-21T10:00:00.000Z', limit: 90, people: [{ name: 'Ann', seconds: 75 }, { name: 'Lee, "Jr"', seconds: 102 }] }]);
  assert.strictEqual(csv, 'date,name,seconds,limit_seconds\r\n2026-12-21T10:00:00.000Z,Ann,75,90\r\n2026-12-21T10:00:00.000Z,"Lee, ""Jr""",102,90\r\n');
  assert.strictEqual(toCsv([]), 'date,name,seconds,limit_seconds\r\n');
});
