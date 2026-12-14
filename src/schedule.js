// Broadcast schedules: which coded cell is sent in slot t.
//
// The *octave carousel* is the contribution of this project.  Slot t belongs
// to octave k = t mod K; octave k owns the index range [2^(k+1)-1, 2^(k+2)-1)
// of the rateless code, which it walks in order.  Each time an octave finishes
// its range it starts a new *epoch* with a fresh salt, i.e. a fresh,
// independent set of coded cells.  Consequences:
//   * every stretch of K slots contains one cell from every scale, so a
//     receiver that is d items behind always sees cells near index ~d, the
//     ones that are most useful to it, whenever it tunes in;
//   * fresh epochs mean a receiver never waits for a loop to come round;
//     the joint decoder combines cells across epochs and salts.
// Everything is a pure function of t, so sender and receivers need no state
// beyond the frame number.
import { mix32 } from './hash.js';

export function groupSalt(id, k, epoch) {
  return mix32((mix32((id ^ Math.imul(k + 1, 0x9e3779b1)) >>> 0) ^ epoch) >>> 0);
}

/** Octave carousel: slot -> {gid, salt, lo, hi, idx, k, epoch}. */
export function carousel(id, K) {
  return (t) => {
    const k = t % K;
    const r = Math.floor(t / K);
    const size = 2 ** (k + 1);
    const epoch = Math.floor(r / size);
    const lo = size - 1;
    return { gid: `${k}:${epoch}`, salt: groupSalt(id, k, epoch), lo, hi: lo + size,
             idx: lo + (r % size), k, epoch };
  };
}

/** Baseline: one rateless stream of length L, looped forever (same salt). */
export function loop(id, L, block = 4096) {
  const salt = groupSalt(id, 255, 0);
  return (t) => {
    const idx = 1 + (t % L);
    const b = Math.floor((idx - 1) / block);
    return { gid: `L${b}`, salt, lo: 1 + b * block, hi: Math.min(1 + (b + 1) * block, L + 1),
             idx, k: -1, epoch: 0 };
  };
}

/**
 * Baseline: a dedicated unicast stream started for this receiver at slot
 * `start` (index = t - start + 1).  This is the one-to-one optimum.
 */
export function dedicated(id, start = 0, block = 4096) {
  const salt = groupSalt(id, 254, 0);
  return (t) => {
    const idx = 1 + (t - start);
    const b = Math.floor((idx - 1) / block);
    return { gid: `D${b}`, salt, lo: 1 + b * block, hi: 1 + (b + 1) * block, idx, k: -1, epoch: 0 };
  };
}

/**
 * Hybrid: every R-th slot carries one raw item (round-robin over the sender's
 * items, sorted by hash); the other slots follow `base`.  Raw cells let a
 * device that is very far behind (or empty) fill up directly, which shrinks the
 * difference the coded cells must resolve.  R = 0 disables raw slots.
 */
export function withRaw(base, R) {
  if (!R) return base;
  return (id, K, n) => {
    const inner = base(id, K, n);
    return (t) => {
      if (n > 0 && t % R === R - 1) {
        const r = Math.floor(t / R);
        return { raw: true, item: r % n, gid: 'raw' };
      }
      return inner(t - Math.floor((t + 1) / R));
    };
  };
}
