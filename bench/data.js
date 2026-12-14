// Deterministic synthetic data shared by benchmarks, tests and the demo.
// Deterministic PRNG (mulberry32).
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const WORDS = 'rice lentil sugar salt tea oil flour soap salt chilli turmeric milk ghee atta dal paneer biscuit candle match battery torch rope bucket'.split(' ');
export function catalog(n, seed = 1) {
  const r = rng(seed);
  return Array.from({ length: n }, (_, i) =>
    `SKU${String(i).padStart(5, '0')}|${WORDS[(r() * WORDS.length) | 0]} ${WORDS[(r() * WORDS.length) | 0]}|${((r() * 900) | 0) + 10}|${(r() * 50) | 0}`);
}

/** Make a stale copy that differs from `items` by exactly `d` symbols. */
export function staleCopy(items, d, seed = 2) {
  const r = rng(seed);
  const copy = items.slice();
  const idx = new Set();
  // half the difference as edits (2 symbols each), the rest as missing rows
  const edits = Math.floor(d / 4), missing = d - 2 * edits;
  while (idx.size < edits + missing) idx.add((r() * copy.length) | 0);
  const pick = [...idx];
  for (const i of pick.slice(0, edits)) copy[i] = copy[i] + '|old';
  const drop = new Set(pick.slice(edits));
  return copy.filter((_, i) => !drop.has(i));
}

