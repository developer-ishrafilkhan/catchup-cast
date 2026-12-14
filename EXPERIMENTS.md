# Experiments

All numbers are reproducible with `node bench/bench.js` (full) or `--quick`.
Raw output: [bench/results.json](bench/results.json) and [bench/RESULTS.md](bench/RESULTS.md).
Machine: Apple Silicon Mac, Node v20.19.5. A *cell* is one coded symbol.

## X0. Python prototype (discarded after porting)

The first simulation of carousel against naive loop used K = 12 octaves, d = 1…256 and 0 decode failures.

- Carousel: 3.0–7.0 slots per difference element.
- Naive loop of a riblt stream: 391–1133 slots per element at small d (a late joiner waits for the loop).

The run at d = 1024 was too slow in Python and was stopped. The JS
implementation replaced it.

## X1. Weighting octaves (rejected)

Weighting octaves linearly (more slots for big octaves) helped large d slightly, but cost up to
3× for small d. **Uniform round robin was kept.**

## X2. Raw-item slots (adopted, R = 4)

n = 4000. Values are cells to decode (median).

| d | no raw slots | 1 in 8 | **1 in 4** | 1 in 2 |
|---|---|---|---|---|
| 10 | 48 | 56 | 72 | 72 |
| 200 | 568 | 624 | 688 | 984 |
| 4000 (empty) | 15952 | 11144 | 8704 | 6216 |

1 in 4 roughly halves the empty-device cost, at a 20–50% cost for small d.

## E1. Cost against difference (n = 4000, random join, 0% loss)

| d | default (hybrid) | carousel only | looped stream | dedicated 1:1 | ideal fountain re-send |
|---|---|---|---|---|---|
| 2 | 24 (p90 40) | 16 | 1816 (p90 3088) | 4 | 4080 |
| 10 | 56 (p90 88) | 48 | 3736 | 29 | 4080 |
| 50 | 240 (p90 288) | 184 | 3896 | 88 | 4080 |
| 200 | 872 (p90 944) | 704 | 8248 | 247 | 4080 |
| 800 | 3136 (p90 3320) | 2832 | 6872 | 1109 | 4080 |
| 2000 | 6288 (p90 6648) | 7168 | 9064 | 2666 | 4080 |

The default costs 2.0–3.5× the dedicated stream for d ≥ 10. At d = 2 the ratio is
higher (6×), because the round robin must reach octave 0.
The crossover with full re-send is around d ≈ 1300 (≈ n/3).

## E2. Frame loss (d = 100)

| loss | cells transmitted |
|---|---|
| 0% | 432 |
| 10% | 472 |
| 30% | 616 |
| 50% | 872 (2.02×, ideal 2×) |

No retransmission logic is needed: any cell is as good as any other at the same scale.

## E3. List size at fixed d = 40

| n | cells | full re-send |
|---|---|---|
| 500 | 152 | 510 |
| 2000 | 200 | 2040 |
| 8000 | 216 | 8160 |
| 32000 | 248 | 32640 |

Growth is ~log n, from the number of octaves.

## E4. Empty device

| n | default | carousel only | ideal fountain |
|---|---|---|---|
| 300 | 608 | 912 | 306 |
| 1000 | 2000 | 3472 | 1020 |
| 4000 | 8728 | 15896 | 4080 |

The default costs ≈2× a fountain re-send. Raw slots are plain round robin; making them
fountain-coded is a ROADMAP item.

## E5. Demo configuration (600 lines, 6 cells per frame, 426-byte frames, 639 Base45 chars)

Headless check: lag 2 → 6 frames; lag 30 → 31; lag 200 → 129; empty → 205
(a plain re-send would be ≈102). Three price edits → 4 frames.

## E6. Optical loopback (headless Chrome, `demo/selftest.html`)

Frames are drawn as real QR codes on a canvas, then decoded with jsQR from pixels.

| Device | Frames decoded | Frames rejected |
|---|---|---|
| 2 behind | 4/4 | 0 |
| 30 behind | 29/29 | 0 |
| empty | 209/209 | 0 |

The rebuilt copy was exact, at ≈30 ms decode per frame (desktop CPU). **Not yet tested with a real
phone camera.**

## E7. Robustness (unit tests)

- 302 randomly damaged frames (bit flips, truncation, garbage): all rejected,
  none crashed the receiver.
- Out-of-order and duplicate frames: fine.
- Sender list changed mid-stream: the receiver rebases and still ends exact.

## Failures and fixes during development

- A fuzz test passed an *undamaged* frame and expected rejection. The test was
  fixed to always damage the frame.
- The demo first claimed "1.4–2.9×" overhead. That was the carousel-only figure.
  It was corrected to "2–3.5×" for the shipped default.
- Importing bench helpers ran the whole benchmark. The helpers were moved to `bench/data.js`.
