# Decisions

| # | Decision | Why | Alternatives rejected |
|---|---|---|---|
| D1 | Build on rateless IBLT, not polynomial or erasure codes | No bound on d is needed; linear-time peeling; MIT reference code | Characteristic polynomials (need t, O(t³)); plain IBLT (fixed size) |
| D2 | Octave carousel: slot t → octave t mod K | Every short window contains cells of every scale, so cost tracks d for any join time | Looping one stream (late joiners wait); weighted octaves (X1: hurts small d) |
| D3 | A fresh salt each time an octave completes a pass | Repeating identical cells gives no information. New salts give new equations. | Repeat same cells (useless after the first pass) |
| D4 | Joint peeling across all salts and epochs, with residual = received − encode(estimate) | The receiver uses every cell it ever saw. Old epochs are dropped when they are fully explained. | Per-epoch decoders (waste cells) |
| D5 | Raw item every 4th slot | Halves empty-device time, costs 20–50% at small d (X2) | No raw slots; 1 in 2 (hurts mid d) |
| D6 | Fixed symbol size per broadcast, padded | IBLT XOR needs equal-length symbols | Variable-length (complex, larger cells) |
| D7 | Order-free digest (XOR h1, XOR h2, count) in every frame | Receiver knows when it is exactly done, without a version number | Version counters (need coordination) |
| D8 | Base45 text + QR alphanumeric mode | ≈ 1.45 bytes of QR per byte, better than base64 in byte mode, and RFC 9285 | Binary QR byte mode (scanner support for binary is patchy) |
| D9 | murmur3, not a cryptographic hash | Speed in browsers, deterministic, no async crypto API | SHA-256 (async in WebCrypto, slower); see SECURITY.md |
| D10 | Zero runtime dependencies, ES modules | Install from GitHub, runs in browsers without a bundler | — |
| D11 | Demo vendors qrcode-generator (MIT) and jsQR (Apache-2.0), hash-checked against npm | Works offline on GitHub Pages; BarcodeDetector is used when available | CDN links (offline and privacy issues) |
| D12 | Apache-2.0 licence | Patent grant matters for a coding scheme | MIT |
| D13 | Not published to npm yet | Publishing is external and needs the owner's approval | — |
