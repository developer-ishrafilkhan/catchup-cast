// Frame wire format (all integers big-endian):
//
//   0  'C' 'C'        magic
//   2  version (1)
//   3  flags (0)
//   4  broadcast id   u32   changes whenever the sender's set changes
//   8  frame number   u32   slots [f*c, f*c + c) of the schedule
//  12  symbol size S  u16
//  14  cells/frame c  u8
//  15  octaves K      u8
//  16  set count      u32   \
//  20  digest h1      u32    > digest of the sender's set (completion test)
//  24  digest h2      u32   /
//  28  c x [ S bytes sum | h1 u32 | h2 u32 | count zigzag-varint ]
//  ..  crc32 of all preceding bytes
//
// Frames travel as Base45 text (RFC 9285) so QR codes can use the dense
// alphanumeric mode.
import { crc32 } from './hash.js';

export const VERSION = 1;
export const HEADER = 28;

export function writeFrame(h, cells) {
  const { S } = h;
  const parts = [];
  let size = HEADER + 4;
  for (const c of cells) {
    const z = c.count >= 0 ? c.count * 2 : -c.count * 2 - 1;
    const v = [];
    let x = z;
    while (x >= 0x80) { v.push((x & 0x7f) | 0x80); x = Math.floor(x / 128); }
    v.push(x);
    parts.push(v);
    size += S + 8 + v.length;
  }
  const out = new Uint8Array(size);
  const dv = new DataView(out.buffer);
  out[0] = 0x43; out[1] = 0x43; out[2] = VERSION; out[3] = 0;
  dv.setUint32(4, h.id); dv.setUint32(8, h.frame); dv.setUint16(12, S);
  out[14] = cells.length; out[15] = h.K;
  dv.setUint32(16, h.count); dv.setUint32(20, h.h1); dv.setUint32(24, h.h2);
  let p = HEADER;
  cells.forEach((c, i) => {
    out.set(c.sum, p); p += S;
    dv.setUint32(p, c.h1); dv.setUint32(p + 4, c.h2); p += 8;
    out.set(parts[i], p); p += parts[i].length;
  });
  dv.setUint32(p, crc32(out, p));
  return out;
}

export function readFrame(buf) {
  if (!(buf instanceof Uint8Array) || buf.length < HEADER + 4) throw new Error('frame too short');
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  if (buf[0] !== 0x43 || buf[1] !== 0x43) throw new Error('bad magic');
  if (buf[2] !== VERSION) throw new Error('unsupported version');
  if (dv.getUint32(buf.length - 4) !== crc32(buf, buf.length - 4)) throw new Error('crc mismatch');
  const h = { id: dv.getUint32(4), frame: dv.getUint32(8), S: dv.getUint16(12), c: buf[14],
              K: buf[15], count: dv.getUint32(16), h1: dv.getUint32(20), h2: dv.getUint32(24) };
  if (h.S < 3 || h.K < 1 || h.K > 24) throw new Error('bad parameters');
  const cells = [];
  let p = HEADER;
  const end = buf.length - 4;
  for (let i = 0; i < h.c; i++) {
    if (p + h.S + 8 > end) throw new Error('truncated cell');
    const sum = buf.slice(p, p + h.S); p += h.S;
    const c1 = dv.getUint32(p), c2 = dv.getUint32(p + 4); p += 8;
    let z = 0, mul = 1;
    for (;;) {
      if (p >= end) throw new Error('truncated varint');
      const b = buf[p++];
      z += (b & 0x7f) * mul;
      if (b < 0x80) break;
      mul *= 128;
      if (mul > 2 ** 49) throw new Error('varint too long');
    }
    cells.push({ sum, h1: c1, h2: c2, count: z % 2 === 0 ? z / 2 : -(z + 1) / 2 });
  }
  if (p !== end) throw new Error('trailing bytes');
  return { header: h, cells };
}

// ---- Base45 (RFC 9285) ---------------------------------------------------
const B45 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';
const B45_INV = new Map([...B45].map((ch, i) => [ch, i]));

export function toBase45(bytes) {
  let s = '';
  for (let i = 0; i + 1 < bytes.length; i += 2) {
    let x = bytes[i] * 256 + bytes[i + 1];
    s += B45[x % 45]; x = Math.floor(x / 45);
    s += B45[x % 45]; s += B45[Math.floor(x / 45)];
  }
  if (bytes.length % 2) {
    const x = bytes[bytes.length - 1];
    s += B45[x % 45] + B45[Math.floor(x / 45)];
  }
  return s;
}

export function fromBase45(str) {
  if (str.length % 3 === 1) throw new Error('bad base45 length');
  const out = [];
  for (let i = 0; i < str.length; i += 3) {
    const v = [...str.slice(i, i + 3)].map((ch) => {
      const n = B45_INV.get(ch);
      if (n === undefined) throw new Error('bad base45 char');
      return n;
    });
    if (v.length === 3) {
      const x = v[0] + v[1] * 45 + v[2] * 2025;
      if (x > 0xffff) throw new Error('bad base45 value');
      out.push(x >> 8, x & 0xff);
    } else {
      const x = v[0] + v[1] * 45;
      if (x > 0xff) throw new Error('bad base45 value');
      out.push(x);
    }
  }
  return new Uint8Array(out);
}
