# Architecture

```
values ─► makeItem (pad to S bytes, h1/h2 = murmur3) ─► Broadcaster
                                                         │ schedule(id,K,n)(t) → slot
                                                         │   coded slot: octave k, epoch e, salt, index i
                                                         │   raw slot:   item #(t/4 mod n)
                                                         ▼
                                    frame f = header(id, digest, S, c, K) + c cells + CRC32
                                                         │ Base45 → QR (alphanumeric)
                                                         ▼
Receiver(localValues) ── push(frame) ─► validate ─► for each cell:
     groups keyed by (octave, epoch): est = encode(local estimate), residual = cell − est
     pure residual? → item recovered → apply to estimate → update every group's residuals → repeat
     digest(estimate) == header digest → done
```

## Modules (`src/`)

| File | Role |
|---|---|
| `hash.js` | murmur3 x86_32, mix32, CRC32 |
| `mapping.js` | riblt-style index sequence per item and salt: P(index i) ≈ 1/(1+i/2) |
| `cells.js` | Items, a block of cells (sum XOR, h1, h2, count), purity test, group encoding, digest |
| `schedule.js` | `carousel` (octave k covers indices [2^(k+1)−1, 2^(k+2)−1), salt per epoch), `loop` and `dedicated` baselines, `withRaw` |
| `frame.js` | Binary frame (28-byte header, cells, CRC32) and Base45 |
| `broadcaster.js` | Stateless `frame(n)`: cached group encodings |
| `receiver.js` | Joint peeling decoder, rebase on a new broadcast id, progress estimate |

## Key invariants

- Item *values* never depend on the salt; only the index mapping does. So a
  recovered item can be subtracted from every group of every epoch.
- The broadcaster is a pure function of `(values, options, n)`. Several
  screens can show the same stream out of step.
- The receiver never throws on input. Bad frames increase `framesRejected`.

## Demo (`demo/`)

- `index.html` + `app.js`: the sender and four simulated phones in one page.
- `receive.html`: the real phone receiver (camera, BarcodeDetector or jsQR).
- `selftest.html`: the optical loopback test.
