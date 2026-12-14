import test from 'node:test';
import assert from 'node:assert/strict';
import { Broadcaster, Receiver, carousel, loop, dedicated, withRaw, toBase45, fromBase45,
         readFrame, writeFrame, makeItem } from '../src/index.js';
import { indicesBelow, forEachIndex } from '../src/mapping.js';
import { encodeGroup, CellBlock } from '../src/cells.js';
import { murmur3 } from '../src/hash.js';
import { rng, catalog, staleCopy } from '../bench/data.js';

const sorted = (a) => [...a].sort();

function sync(items, local, { schedule, join = 0, loss = 0, seed = 1, maxFrames = 100000, c } = {}) {
  const b = new Broadcaster(items, { schedule, cellsPerFrame: c });
  const r = new Receiver(local, { schedule });
  const rand = rng(seed);
  let f = join, n = 0;
  while (!r.done && n < maxFrames) {
    const fr = b.frame(f++);
    n++;
    if (rand() >= loss) r.push(fr);
  }
  return { r, b, frames: n };
}

test('murmur3 matches reference vectors', () => {
  const e = new TextEncoder();
  assert.equal(murmur3(e.encode(''), 0), 0);
  assert.equal(murmur3(e.encode(''), 1), 0x514e28b7);
  assert.equal(murmur3(e.encode('hello'), 0), 0x248bfa47);
  assert.equal(murmur3(e.encode('The quick brown fox jumps over the lazy dog'), 0x9747b28c), 0x2fa826cd);
});

test('mapping: starts at 0, strictly increasing, density ~ 1/(1+i/2)', () => {
  const hits = new Array(64).fill(0);
  const N = 6000;
  for (let x = 0; x < N; x++) {
    const it = makeItem('item' + x);
    const idx = indicesBelow(it.h1, it.h2, 12345, 64);
    assert.equal(idx[0], 0);
    for (let k = 1; k < idx.length; k++) assert.ok(idx[k] > idx[k - 1]);
    for (const i of idx) hits[i]++;
  }
  for (const i of [1, 2, 6, 20, 63]) {
    assert.ok(Math.abs(hits[i] / N - 1 / (1 + i / 2)) < 0.03, `index ${i}: ${hits[i] / N}`);
  }
});

test('mapping: different salts give independent sequences', () => {
  const it = makeItem('same item');
  const a = indicesBelow(it.h1, it.h2, 1, 5000).join();
  const b = indicesBelow(it.h1, it.h2, 2, 5000).join();
  assert.notEqual(a, b);
});

test('group encoding equals sum of per-item windows; window slices agree', () => {
  const items = catalog(300).map(makeItem);
  const whole = encodeGroup(items, 77, 0, 200, 64);
  const part = encodeGroup(items, 77, 50, 120, 64);
  for (let j = 0; j < 70; j++) {
    assert.equal(part.cnt[j], whole.cnt[50 + j]);
    assert.equal(part.h1[j], whole.h1[50 + j]);
    assert.deepEqual(part.sums.slice(j * 64, j * 64 + 64), whole.sums.slice((50 + j) * 64, (51 + j) * 64));
  }
});

test('cell purity: single item recovered, two items rejected', () => {
  const a = makeItem('alpha'), b = makeItem('beta');
  const blk = new CellBlock(1, 16);
  blk.toggle(0, a, 1);
  assert.equal(blk.pure(0).item.key, a.key);
  blk.toggle(0, b, 1);
  assert.equal(blk.pure(0), null);
  blk.toggle(0, a, -1);
  blk.toggle(0, a, -1);   // b - a: count 0
  assert.equal(blk.pure(0), null);
});

test('frame codec round-trips and base45 matches RFC 9285 examples', () => {
  const e = new TextEncoder();
  assert.equal(toBase45(e.encode('AB')), 'BB8');
  assert.equal(toBase45(e.encode('Hello!!')), '%69 VD92EX0');
  assert.equal(toBase45(e.encode('base-45')), 'UJCLQE7W581');
  assert.equal(new TextDecoder().decode(fromBase45('QED8WEX0')), 'ietf!');
  const cells = [{ sum: new Uint8Array(10).fill(7), h1: 1, h2: 2, count: -5 },
                 { sum: new Uint8Array(10).fill(9), h1: 0xffffffff, h2: 0, count: 123456 }];
  const h = { id: 42, frame: 7, S: 10, K: 9, count: 1000, h1: 3, h2: 4 };
  const fr = writeFrame(h, cells);
  const back = readFrame(fromBase45(toBase45(fr)));
  assert.deepEqual(back.header, { ...h, c: 2 });
  assert.deepEqual(back.cells.map((c) => [...c.sum, c.h1, c.h2, c.count]),
                   cells.map((c) => [...c.sum, c.h1, c.h2, c.count]));
});

test('corrupted or garbage frames are rejected without throwing', () => {
  const b = new Broadcaster(catalog(50));
  const r = new Receiver([]);
  const good = b.frame(0);
  const rand = rng(9);
  for (let k = 0; k < 300; k++) {
    // always damage the frame: truncate it, flip a byte, or both
    const truncate = rand() < 0.5;
    const bad = good.slice(0, truncate ? 1 + Math.floor(rand() * (good.length - 1)) : good.length);
    if (!truncate || rand() < 0.5) bad[Math.floor(rand() * bad.length)] ^= 1 + Math.floor(rand() * 255);
    r.push(bad);
  }
  r.push('not base45 ~~');
  r.push('');
  assert.equal(r.status().framesRejected, 302);
  assert.equal(r.status().have, 0);
});

for (const [name, schedule] of [['default (hybrid)', undefined], ['carousel', carousel]]) {
  test(`${name}: exact catch-up for many difference sizes and join times`, () => {
    const items = catalog(1500);
    for (const d of [0, 1, 3, 20, 150, 700]) {
      for (const join of [0, 977, 31337]) {
        const local = staleCopy(items, d, d + join);
        const { r } = sync(items, local, { schedule, join });
        assert.ok(r.done, `d=${d} join=${join}`);
        assert.deepEqual(sorted(r.values()), sorted(items));
      }
    }
  });
}

test('empty receiver gets the whole set; empty sender empties the receiver', () => {
  const items = catalog(400);
  let { r } = sync(items, []);
  assert.deepEqual(sorted(r.values()), sorted(items));
  ({ r } = sync([], items));
  assert.deepEqual(r.values(), []);
});

test('heavy frame loss only slows things down', () => {
  const items = catalog(1000);
  const local = staleCopy(items, 60, 4);
  const clean = sync(items, local, { join: 500 });
  const lossy = sync(items, local, { join: 500, loss: 0.5, seed: 3 });
  assert.ok(lossy.r.done);
  assert.deepEqual(sorted(lossy.r.values()), sorted(items));
  assert.ok(lossy.frames < 4 * clean.frames + 20);
});

test('frames can arrive out of order and repeated', () => {
  const items = catalog(600);
  const local = staleCopy(items, 40, 5);
  const b = new Broadcaster(items);
  const r = new Receiver(local);
  const order = Array.from({ length: 400 }, (_, i) => 2000 + i);
  const rand = rng(12);
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  for (const f of order) { r.push(b.frame(f)); r.push(b.frame(f)); if (r.done) break; }
  assert.ok(r.done);
  assert.deepEqual(sorted(r.values()), sorted(items));
});

test('receiver follows a sender whose set changes mid-stream (rebase)', () => {
  const v1 = catalog(500);
  const v2 = staleCopy(v1, 30, 8).concat(['brand new row']);
  const r = new Receiver(staleCopy(v1, 80, 2));
  const b1 = new Broadcaster(v1);
  for (let f = 0; f < 3; f++) r.push(b1.frame(f)); // partial progress on v1
  const b2 = new Broadcaster(v2);
  let f = 100;
  while (!r.done && f < 5000) r.push(b2.frame(f++));
  assert.ok(r.done);
  assert.deepEqual(sorted(r.values()), sorted(new Set(v2)));
});

test('work is independent of the dataset size at a fixed difference', () => {
  const frames = [];
  for (const n of [500, 8000]) {
    const items = catalog(n, 21);
    frames.push(sync(items, staleCopy(items, 30, 22), { join: 4242 }).frames);
  }
  assert.ok(frames[1] < 2.5 * frames[0] + 4, `small ${frames[0]} vs large ${frames[1]}`);
});

test('octave carousel beats a looped single stream for late joiners', () => {
  const items = catalog(2000);
  const local = staleCopy(items, 10, 3);
  const loopS = (id, K) => loop(id, 2 ** (K + 1));
  let car = 0, lp = 0;
  for (const join of [700, 1900, 3100]) {
    car += sync(items, local, { schedule: carousel, join }).frames;
    lp += sync(items, local, { schedule: loopS, join }).frames;
  }
  assert.ok(car * 3 < lp, `carousel ${car} vs loop ${lp}`);
});

test('dedicated stream baseline decodes (sanity)', () => {
  const items = catalog(800);
  const { r } = sync(items, staleCopy(items, 100, 6), { schedule: (id) => dedicated(id, 0), c: 1 });
  assert.ok(r.done);
});

test('withRaw interleaves raw items and keeps the coded slots dense', () => {
  const s = withRaw(carousel, 4)(1, 6, 10);
  const raws = [];
  for (let t = 0; t < 40; t++) if (s(t).raw) raws.push(s(t).item);
  assert.deepEqual(raws, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  const base = carousel(1, 6);
  const coded = [];
  for (let t = 0; t < 40; t++) if (!s(t).raw) coded.push(s(t).gid + '/' + s(t).idx);
  assert.deepEqual(coded, Array.from({ length: 30 }, (_, i) => base(i).gid + '/' + base(i).idx));
});

test('items longer than the symbol size are rejected by the sender', () => {
  assert.throws(() => new Broadcaster(['x'.repeat(100)], { symbolSize: 20 }));
});

test('unicode items survive', () => {
  const items = ['चावल 5kg | ₹420', 'café ☕', '数据', '🙂 emoji row'];
  const { r } = sync(items, ['café ☕']);
  assert.deepEqual(sorted(r.values()), sorted(items));
});

test('estimateRemaining tracks the difference', () => {
  const items = catalog(2000);
  const local = staleCopy(items, 400, 30);
  const b = new Broadcaster(items);
  const r = new Receiver(local);
  for (let f = 0; f < 12; f++) r.push(b.frame(f));
  const est = r.estimateRemaining();
  assert.ok(est > 100 && est < 1600, `estimate ${est}`);
  while (!r.done) r.push(b.frame(r.framesSeen + 1000));
  assert.equal(r.estimateRemaining(), 0);
});
