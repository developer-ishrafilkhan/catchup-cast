# catchup-cast

**One looping broadcast brings every device up to date, each in time proportional
to how far behind *it* is.** No return channel, no version numbers, no per-device
stream. Works over an animated QR code, so one laptop screen can update a room
full of offline phones.

**Live demo:** https://developer-ishrafilkhan.github.io/catchup-cast/ (open the
receiver on your phone and point it at the screen).

```
            one screen, looping                         offline phones (different old copies)
  ┌────────────────────────────┐        ┌──────────────┐  2 changes behind  → done in ~1 s
  │  ▓▓ ▓ ▓▓  animated QR  ▓▓▓ │ ─────► │ Receiver     │  30 changes behind → ~5 s
  │  ▓ ▓▓▓  (coded cells)  ▓ ▓ │        │ (any start,  │  200 changes       → ~22 s
  └────────────────────────────┘        │  any moment) │  empty phone       → full download
                                        └──────────────┘
```

> **Status:** research prototype (v0.1). The library is tested (20 unit tests
> plus an optical self-test that draws and re-reads real QR frames). It has not
> yet been field-tested with many phones. See [Limitations](#limitations).

## The problem

You have a list (prices, medicines, contacts, a checklist, an offline map's
points of interest) and many devices holding *different* old copies of it. The
devices may have no network, or you may not want them online. Today you can:

- **Re-send everything** (fountain-coded animated QR such as TXQR, BC-UR or
  libcimbar; data carousels). Every device waits for the *whole* list, even if
  it is missing one line.
- **Send a patch.** That needs to know each device's version, which a one-way
  broadcast can't ask.
- **Use set reconciliation** (IBLT, rateless IBLT). It is efficient, but was
  designed for one sender and *one* receiver starting together. On a looping
  broadcast, a device that tunes in late with a small difference waits for the
  loop to come round (measured: 75× longer than catchup-cast at d = 2).

## What catchup-cast adds

The **octave carousel**, a broadcast schedule for rateless set reconciliation:

1. Slots cycle through coded cells of every size scale (octave *k* covers code
   indices ≈ 2^k … 2^(k+1)), so every short stretch of the broadcast contains
   cells tuned to *every* possible difference size.
2. Each octave restarts with **fresh hashing (a new salt)** once it has been
   fully sent, so late joiners never wait for a loop.
3. Receivers **decode jointly across salts and restarts**: an item recovered
   from any cell is subtracted from every stored cell of every epoch.
4. One slot in four carries a **raw item** (round robin). Nearly current
   devices ignore these, while empty or very stale devices fill up from them
   directly. This halves first-sync time.

Result: a device that is *d* items behind decodes after watching about
**2–3.5× the cells a private one-to-one stream would need**, whenever it joins,
from whatever copy it has. Cost grows only slowly with the list size, and the
same broadcast serves everyone simultaneously.

## Results (from `node bench/bench.js`, 4,000-item list, random join time)

| Device is d items behind | catchup-cast | looped stream | private 1:1 stream (lower bound) | re-send everything |
|---|---|---|---|---|
| 2 | 24 cells | 1,816 | 4 | 4,080 |
| 10 | 56 | 3,736 | 29 | 4,080 |
| 50 | 240 | 3,896 | 88 | 4,080 |
| 200 | 872 | 8,248 | 247 | 4,080 |
| 800 | 3,136 | 6,872 | 1,109 | 4,080 |
| 2,000 | 6,288 | 9,064 | 2,666 | 4,080 |

- **List size barely matters:** at d = 40, 152 → 248 cells while the list grows from 500 to 32,000 items.
- **Frame loss:** at 50% loss it needs 2.0× the transmissions (ideal: 2×).
- **The honest trade-off:** past d ≈ n/3, re-sending everything is cheaper. A
  brand-new device takes about 2× an ideal fountain re-send. Full tables are in
  [EXPERIMENTS.md](EXPERIMENTS.md).

In the demo (600-line list, 6 cells per QR frame, 6 frames/s): a phone 2 changes behind needs
~4–6 frames (about 1 s), 30 behind ~30 frames (5 s), and an empty phone ~205 frames (34 s).

## Install and use

Zero dependencies, ES modules, works in browsers and Node ≥ 18.

```sh
npm install github:developer-ishrafilkhan/catchup-cast
```

```js
import { Broadcaster, Receiver } from 'catchup-cast';

// Sender: any list of strings or Uint8Arrays
const tower = new Broadcaster(priceList, { cellsPerFrame: 6 });
let f = 0;
setInterval(() => showQr(tower.frameText(f++)), 1000 / 6);   // Base45 text, QR alphanumeric mode

// Each device: start from whatever copy it has (or [])
const phone = new Receiver(savedCopy);
onQrScanned((text) => {
  phone.push(text);                 // any frames, any order, losses are fine
  if (phone.done) save(phone.values());
});
```

API in brief:
- `new Broadcaster(values, { cellsPerFrame=8, symbolSize, octaves, schedule })`:
  `.frame(n)` returns a `Uint8Array`; `.frameText(n)` returns a Base45 string.
  Both are pure functions of `n`, so the stream can loop forever or run on
  several screens at once.
- `new Receiver(values, { schedule })`: `.push(frame)` (bytes or text; bad
  frames are counted and ignored). Then use `.done`, `.values()`,
  `.added`/`.removed`, `.estimateRemaining()` and `.status()`. When the
  sender's list changes mid-stream, the receiver rebases automatically.

Run the demo locally:

```sh
git clone https://github.com/developer-ishrafilkhan/catchup-cast && cd catchup-cast
python3 -m http.server 8000      # then open http://localhost:8000/demo/
npm test                         # 20 tests
node bench/bench.js --quick      # benchmarks (~10 s)
node examples/node-demo.js       # command-line walkthrough
```

The phone camera needs https, so use the GitHub Pages link above or your own
https host. `demo/selftest.html` runs the optical loopback test in any browser.

## Where it fits

- Updating offline or air-gapped devices: field-team phones, clinic tablets,
  kiosk displays, hardware wallets' address books.
- Classrooms and events: one projector, many phones, no Wi-Fi.
- Any one-way medium that carries frames: QR, audio modems, LoRa or satellite
  broadcast, a USB stick that is re-used.

## Limitations

- **Overhead vs a private stream:** 2–3.5× more cells than a dedicated
  one-to-one stream. This is the price of serving everyone with one broadcast.
- **Big differences:** past about a third of the list, re-sending everything is
  cheaper. Empty devices take ~2× an ideal fountain re-send.
- **Set semantics:** an edit is "remove the old line, add the new one" (2
  symbols). Item size is fixed per broadcast (padded to the longest item).
- **Throughput:** limited by QR, about 400 bytes per frame at a comfortable
  density. At 6 frames/s that is ~2.4 KB/s.
- **No authentication:** anyone who can show a QR code to your camera can send
  you a list. See [SECURITY.md](SECURITY.md).
- **Patents:** a related US patent was found and has not been reviewed. See
  [LICENSES.md](LICENSES.md).

## Documents

[RESEARCH.md](RESEARCH.md) · [PRIOR_ART.md](PRIOR_ART.md) · [EXPERIMENTS.md](EXPERIMENTS.md) ·
[DECISIONS.md](DECISIONS.md) · [STATUS.md](STATUS.md) · [ROADMAP.md](ROADMAP.md) ·
[SECURITY.md](SECURITY.md) · [CONTRIBUTING.md](CONTRIBUTING.md) · [LICENSES.md](LICENSES.md)

## License

Apache-2.0 (library). Demo vendors qrcode-generator (MIT) and jsQR (Apache-2.0).
