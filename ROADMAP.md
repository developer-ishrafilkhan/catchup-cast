# Roadmap

## Next (v0.2)
- Field test with 5+ real phones (Android and iOS) at 2–3 m from a laptop; measure decode rate and seconds to done.
- Fountain-code the raw slots, so an empty device costs ≈1.05× a re-send instead of ≈2×.
- Adaptive raw ratio: the sender lowers raw slots when its list rarely changes.
- Fix the small-d overhead (d = 2 costs 6× the optimum): give octave 0 two slots per round.

## Later
- Signed broadcasts (Ed25519 signature item + pinned key), see SECURITY.md.
- Other transports: audio modem, Web Bluetooth advertisements, LoRa.
- A printed "reconciliation sheet": a fixed set of codes on paper that any copy can scan.
- Key-value mode (edit = 1 symbol instead of 2) via per-key versioning.
- WASM/SIMD peeling for lists over 1 million items.
- Formal analysis of the carousel's expected cost; write-up for peer review.

## Not planned
- Two-way protocols. The point is one-way.
