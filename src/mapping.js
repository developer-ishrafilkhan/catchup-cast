// Rateless-IBLT index mapping (Yang, Gilad & Alizadeh, SIGCOMM 2024), with a
// per-group salt.  An item lands in coded cell i with probability
// ~ 1/(1 + i/2).  The salt is the new ingredient: the same item gets an
// independent index sequence in every (octave, epoch) group, while its
// *value* stays the same, so cells from different groups can be peeled
// jointly.
import { mix32 } from './hash.js';

/**
 * Calls fn(index) for every index in [lo, hi) that the item maps to under
 * `salt`.  Indices start at 0 and strictly increase.
 */
export function forEachIndex(h1, h2, salt, lo, hi, fn) {
  let s = mix32(h1 ^ mix32((salt ^ h2) >>> 0)) >>> 0;
  let i = 0;
  while (i < hi) {
    if (i >= lo) fn(i);
    s = (s + 0x9e3779b9) >>> 0;
    const u = mix32(s) / 4294967296; // [0, 1)
    const g = Math.ceil((i + 1.5) * (1 / Math.sqrt(1 - u) - 1));
    i += g > 0 ? g : 1;
  }
}

/** All indices < hi (testing / inspection). */
export function indicesBelow(h1, h2, salt, hi) {
  const out = [];
  forEachIndex(h1, h2, salt, 0, hi, (i) => out.push(i));
  return out;
}
