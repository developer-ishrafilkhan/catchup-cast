import { CellBlock, encodeGroup, makeItem } from './cells.js';
import { readFrame, fromBase45 } from './frame.js';
import { forEachIndex } from './mapping.js';
import { defaultSchedule } from './broadcaster.js';

const dec = new TextDecoder();

/**
 * Catches a local copy up with a broadcast, from any starting point.
 *
 * The receiver keeps its current best guess of the sender's set (`estimate`).
 * For every received cell it stores the residual  remote_cell - encode(estimate)
 * and peels residuals that hold a single item.  A peeled item updates the
 * estimate and therefore *every* stored residual of *every* group (salt) it
 * maps to: this joint peeling across epochs is what lets a receiver use
 * whatever cells it happens to see, in any order, with any losses.
 */
export class Receiver {
  /**
   * @param {Iterable<string|Uint8Array>} values  the receiver's current (possibly stale or empty) copy
   * @param {object} [o]
   * @param {(id:number, K:number) => (t:number) => object} [o.schedule]  must match the sender
   */
  constructor(values = [], o = {}) {
    this.estimate = new Map();
    for (const v of values) { const it = makeItem(v); this.estimate.set(it.key, it); }
    this._schedule = o.schedule ?? defaultSchedule;
    this.id = null;
    this.groups = new Map();
    this.latestEpoch = new Map();
    this.target = null;
    this.added = [];
    this.removed = [];
    this.framesSeen = 0;
    this.framesRejected = 0;
    this.cellsUsed = 0;
    this._dg = { h1: 0, h2: 0, count: 0 };
    for (const it of this.estimate.values()) this._dgToggle(it, 1);
    this._queue = [];
  }

  _dgToggle(it, sign) {
    this._dg.h1 = (this._dg.h1 ^ it.h1) >>> 0;
    this._dg.h2 = (this._dg.h2 ^ it.h2) >>> 0;
    this._dg.count += sign;
  }

  get done() {
    const t = this.target;
    return !!t && t.count === this._dg.count && t.h1 === this._dg.h1 && t.h2 === this._dg.h2;
  }

  /** Feed one frame (Uint8Array or Base45 text).  Never throws on bad input. */
  push(frame) {
    let parsed;
    try {
      parsed = readFrame(typeof frame === 'string' ? fromBase45(frame) : frame);
    } catch {
      this.framesRejected++;
      return this.status();
    }
    const { header: h, cells } = parsed;
    if (h.id !== this.id) this._rebase(h);
    this.framesSeen++;
    if (this.done) return this.status();
    for (let i = 0; i < cells.length; i++) this._addCell(h.frame * h.c + i, cells[i]);
    this._peel();
    return this.status();
  }

  _rebase(h) {
    this.id = h.id;
    this.S = h.S;
    this.K = h.K;
    this.slot = this._schedule(h.id, h.K, h.count);
    this.target = { count: h.count, h1: h.h1, h2: h.h2 };
    this.groups.clear();
    this.latestEpoch.clear();
    this._queue = [];
    // Items too long for this broadcast's symbol size cannot be in the sender's set.
    for (const it of [...this.estimate.values()]) {
      if (it.bytes.length > this.S - 2) this._apply(it, -1, false);
    }
  }

  _addCell(t, cell) {
    const info = this.slot(t);
    if (info.raw) {
      // A raw cell carries one item of the sender's set verbatim.
      const tmp = new CellBlock(1, this.S);
      tmp.sums.set(cell.sum);
      tmp.h1[0] = cell.h1; tmp.h2[0] = cell.h2; tmp.cnt[0] = cell.count;
      const p = tmp.pure(0);
      if (p && p.sign === 1 && !this.estimate.has(p.item.key)) {
        this.cellsUsed++;
        this._apply(p.item, 1, true);
      }
      return;
    }
    if (info.k >= 0) {
      const prev = this.latestEpoch.get(info.k);
      if (prev === undefined || info.epoch > prev) {
        this.latestEpoch.set(info.k, info.epoch);
        if (prev !== undefined) this._close(info.k, info.epoch);
      } else if (info.epoch < prev) {
        // stale frame from an older epoch: still usable, but the group may be closed
      }
    }
    let g = this.groups.get(info.gid);
    if (!g) {
      g = { salt: info.salt, lo: info.lo, hi: info.hi, k: info.k, epoch: info.epoch,
            est: encodeGroup(this.estimate.values(), info.salt, info.lo, info.hi, this.S),
            res: new CellBlock(info.hi - info.lo, this.S), has: new Uint8Array(info.hi - info.lo),
            nHas: 0 };
      this.groups.set(info.gid, g);
    } else if (!g.est) {
      g.est = encodeGroup(this.estimate.values(), g.salt, g.lo, g.hi, this.S);
    }
    const j = info.idx - g.lo;
    if (g.has[j]) return;
    g.has[j] = 1;
    g.nHas++;
    this.cellsUsed++;
    const S = this.S, o = j * S, r = g.res, e = g.est;
    for (let x = 0; x < S; x++) r.sums[o + x] = cell.sum[x] ^ e.sums[o + x];
    r.h1[j] = (cell.h1 ^ e.h1[j]) >>> 0;
    r.h2[j] = (cell.h2 ^ e.h2[j]) >>> 0;
    r.cnt[j] = cell.count - e.cnt[j];
    this._queue.push(g, j);
  }

  /** An octave moved to a new epoch: older groups of it get no new cells. */
  _close(k, epoch) {
    for (const [gid, g] of this.groups) {
      if (g.k === k && g.epoch < epoch && g.est) {
        g.est = null; // only residuals of received cells are still needed
        let live = false;
        for (let j = 0; j < g.has.length && !live; j++) if (g.has[j] && !g.res.isZero(j)) live = true;
        if (!live) this.groups.delete(gid);
      }
    }
  }

  _peel() {
    const q = this._queue;
    while (q.length && !this.done) {
      const j = q.pop();
      const g = q.pop();
      const p = g.res.pure(j);
      if (p) this._apply(p.item, p.sign, true);
    }
    if (this.done) this._queue = [];
  }

  /** sign +1: item belongs to the sender's set; -1: it does not. */
  _apply(item, sign, fromCell) {
    const have = this.estimate.has(item.key);
    if ((sign === 1 && have) || (sign === -1 && !have)) return; // inconsistent: ignore
    if (sign === 1) { this.estimate.set(item.key, item); this.added.push(item); }
    else { this.estimate.delete(item.key); this.removed.push(item); }
    this._dgToggle(item, sign);
    for (const g of this.groups.values()) {
      forEachIndex(item.h1, item.h2, g.salt, g.lo, g.hi, (i) => {
        const j = i - g.lo;
        if (g.est) g.est.toggle(j, item, sign);
        if (g.has[j]) {
          g.res.toggle(j, item, -sign);
          if (fromCell) this._queue.push(g, j);
        }
      });
    }
  }

  /** Estimated number of differences still to recover (for progress bars). */
  estimateRemaining() {
    if (!this.target) return null;
    if (this.done) return 0;
    const D = this.target.count - this._dg.count;
    let num = 0, den = 0;
    for (const g of this.groups.values()) {
      for (let j = 0; j < g.has.length; j++) {
        if (!g.has[j]) continue;
        const p = 1 / (1 + (g.lo + j) / 2);
        num += (g.res.cnt[j] - D * p) ** 2;
        den += p * (1 - p);
      }
    }
    return Math.max(Math.abs(D), den > 0 ? num / den : 0);
  }

  status() {
    return {
      done: this.done, framesSeen: this.framesSeen, framesRejected: this.framesRejected,
      cellsUsed: this.cellsUsed, have: this._dg.count, target: this.target?.count ?? null,
      added: this.added.length, removed: this.removed.length,
    };
  }

  /** Current copy as strings (UTF-8). */
  values() {
    return [...this.estimate.values()].map((it) => dec.decode(it.bytes));
  }

  /** Current copy as raw bytes. */
  bytes() {
    return [...this.estimate.values()].map((it) => it.bytes);
  }
}
