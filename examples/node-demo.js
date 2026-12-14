// Command-line walkthrough: one broadcaster, three receivers with different old copies.
// Run: node examples/node-demo.js
import { Broadcaster, Receiver } from '../src/index.js';

const today = Array.from({ length: 1000 }, (_, i) => `SKU-${String(i).padStart(4, '0')} price ${100 + (i * 7) % 400}`);

// Each device's copy differs from today's by a different amount.
const stale = (k) => today.map((v, i) => (i % Math.floor(1000 / k) === 0 ? v.replace('price', 'old-price') : v));
const devices = {
  'nearly current': new Receiver(stale(3)),
  'a week old': new Receiver(stale(60)),
  'brand new, empty': new Receiver([]),
};

const tower = new Broadcaster(today, { cellsPerFrame: 8 });
const start = { 'nearly current': 517, 'a week old': 90210, 'brand new, empty': 4242 };

for (const [name, rx] of Object.entries(devices)) {
  let f = start[name]; // each device tunes in at a different moment
  let seen = 0;
  while (!rx.done) { rx.push(tower.frameText(f++)); seen++; }
  const exact = JSON.stringify([...rx.values()].sort()) === JSON.stringify([...today].sort());
  console.log(`${name.padEnd(26)} done after ${String(seen).padStart(4)} frames  lines changed +${rx.added.length} -${rx.removed.length}  exact=${exact}`);
}
console.log(`(one frame = ${tower.frame(0).length} bytes, ${tower.frameText(0).length} QR characters)`);
