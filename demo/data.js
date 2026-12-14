// A deterministic village-shop price list, plus helpers to edit it.
const GOODS = [
  'Rice', 'Atta', 'Toor dal', 'Moong dal', 'Sugar', 'Salt', 'Tea', 'Mustard oil', 'Sunflower oil', 'Ghee',
  'Soap', 'Detergent', 'Toothpaste', 'Matches', 'Candles', 'Batteries', 'Torch', 'Biscuits', 'Poha', 'Besan',
  'Turmeric', 'Chilli powder', 'Jeera', 'Rajma', 'Chana', 'Jaggery', 'Milk powder', 'Noodles', 'Rope', 'Bucket',
];
const SIZES = ['250 g', '500 g', '1 kg', '2 kg', '5 kg', '1 L', '2 L', 'pack of 4', 'pack of 10', 'single'];
const STOCK = ['in stock', 'low', 'out of stock'];

export function rand(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function row(id, r) {
  const g = GOODS[(r() * GOODS.length) | 0];
  const s = SIZES[(r() * SIZES.length) | 0];
  const price = 5 + Math.round(r() * 120) * 5;
  return `#${String(id).padStart(4, '0')} ${g} ${s} | ₹${price} | ${STOCK[(r() * 2.4) | 0]}`;
}

export function priceList(n, seed = 7) {
  const r = rand(seed);
  return Array.from({ length: n }, (_, i) => row(i + 1, r));
}

const idOf = (line) => line.slice(0, 5);

/** Apply `k` edits of a kind and return the new list (new array). */
export function edit(list, kind, k, seed) {
  const r = rand(seed);
  const out = list.slice();
  if (kind === 'price') {
    for (let x = 0; x < k && out.length; x++) {
      const i = (r() * out.length) | 0;
      out[i] = out[i].replace(/₹\d+/, `₹${5 + Math.round(r() * 120) * 5}`);
    }
  } else if (kind === 'add') {
    let next = out.reduce((m, l) => Math.max(m, +idOf(l).slice(1)), 0) + 1;
    for (let x = 0; x < k; x++) out.push(row(next++, r));
  } else if (kind === 'remove') {
    for (let x = 0; x < k && out.length; x++) out.splice((r() * out.length) | 0, 1);
  }
  return out;
}

/** A copy that is `lag` changes behind `list` (some edited, some missing). */
export function behind(list, lag, seed) {
  if (lag === Infinity) return [];
  const r = rand(seed);
  let out = list.slice();
  const edits = Math.ceil(lag / 2);
  for (let x = 0; x < edits; x++) {
    const i = (r() * out.length) | 0;
    out[i] = out[i].replace(/₹\d+/, `₹${5 + Math.round(r() * 120) * 5}`);
  }
  for (let x = 0; x < lag - edits && out.length; x++) out.splice((r() * out.length) | 0, 1);
  return out;
}
