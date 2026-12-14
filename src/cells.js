// Items, coded cells and group encoding.
//
// An item is arbitrary bytes (<= symbolSize - 2).  Its symbol is
// [len_hi, len_lo, bytes..., 0 padding] of exactly `symbolSize` bytes, so
// symbols can be XOR-ed.  A cell holds XOR(symbols), XOR(h1), XOR(h2), count.
import { itemHash } from './hash.js';
import { forEachIndex } from './mapping.js';

const enc = new TextEncoder();

export function makeItem(value) {
  const bytes = typeof value === 'string' ? enc.encode(value) : new Uint8Array(value);
  const [h1, h2] = itemHash(bytes);
  return { bytes, h1, h2, key: h1.toString(16) + ':' + h2.toString(16) };
}

/** A block of `n` cells. */
export class CellBlock {
  constructor(n, S) {
    this.n = n;
    this.S = S;
    this.sums = new Uint8Array(n * S);
    this.h1 = new Uint32Array(n);
    this.h2 = new Uint32Array(n);
    this.cnt = new Int32Array(n);
  }

  /** XOR an item into cell j with sign +1/-1. */
  toggle(j, item, sign) {
    const o = j * this.S;
    const b = item.bytes;
    const len = b.length;
    this.sums[o] ^= len >>> 8;
    this.sums[o + 1] ^= len & 0xff;
    for (let x = 0; x < len; x++) this.sums[o + 2 + x] ^= b[x];
    this.h1[j] ^= item.h1;
    this.h2[j] ^= item.h2;
    this.cnt[j] += sign;
  }

  isZero(j) {
    if (this.cnt[j] !== 0 || this.h1[j] !== 0 || this.h2[j] !== 0) return false;
    const o = j * this.S;
    for (let x = 0; x < this.S; x++) if (this.sums[o + x] !== 0) return false;
    return true;
  }

  /** If cell j holds exactly one item (count +-1, hash matches), return it. */
  pure(j) {
    const c = this.cnt[j];
    if (c !== 1 && c !== -1) return null;
    const o = j * this.S;
    const len = (this.sums[o] << 8) | this.sums[o + 1];
    if (len > this.S - 2) return null;
    for (let x = o + 2 + len; x < o + this.S; x++) if (this.sums[x] !== 0) return null;
    const item = makeItem(this.sums.slice(o + 2, o + 2 + len));
    if (item.h1 !== this.h1[j] || item.h2 !== this.h2[j]) return null;
    return { item, sign: c };
  }
}

/** Encode `items` into the cells [lo, hi) of the code under `salt`. */
export function encodeGroup(items, salt, lo, hi, S) {
  const block = new CellBlock(hi - lo, S);
  for (const it of items) {
    forEachIndex(it.h1, it.h2, salt, lo, hi, (i) => block.toggle(i - lo, it, 1));
  }
  return block;
}

/** Order-free digest of a set: XOR of h1, XOR of h2, count. */
export function digest(items) {
  let a = 0, b = 0, n = 0;
  for (const it of items) { a ^= it.h1; b ^= it.h2; n++; }
  return { h1: a >>> 0, h2: b >>> 0, count: n };
}
