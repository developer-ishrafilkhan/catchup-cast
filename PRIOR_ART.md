# Prior art

Searched in December 2026 (web and arXiv; titles and abstracts, plus full text where available).
Sources were treated as reference material only.

## Directly related

| Work | What it does | How catchup-cast differs |
|---|---|---|
| **Rateless IBLT**, Yang, Gilad & Alizadeh, SIGCOMM 2024 (arXiv:2402.02668); MIT-licensed Go code `riblt` | Infinite coded-symbol stream, so the receiver decodes after ≈1.35–1.7·d symbols *from the start of the stream*. Notes "universality": one stream serves any receiver. | A receiver that joins *mid-stream* misses the dense early symbols and must wait for a loop. catchup-cast adds the octave carousel (per-scale sub-streams), salted epochs and joint cross-epoch peeling, so a join at any moment costs O(d). Index distribution and gap formula follow riblt (credited in NOTICE). |
| **DeltaCast** (MobiSys 2005) | Broadcasts to receivers holding different versions, using hierarchical hashes and erasure coding. | It is a version/file-tree design (hash tree descent, with differences found per level). catchup-cast is set reconciliation with a rateless code and no version structure. Same goal, different mechanism. Credited as the nearest conceptual ancestor. |
| **One-way / broadcast reconciliation with characteristic polynomials** (Minsky, Trachtenberg, Starobinski line of work) | A single message lets any receiver with difference ≤ t reconcile. | It needs a known bound t, and the message size is fixed by t. It is not rateless and has no streaming or late-joiner schedule. Decoding is O(t³) interpolation. |
| **Multi-party IBLT reconciliation** (e.g. "partial extraction", arXiv 2008.00879, and related) | Reconciling several parties with IBLTs. | These assume rounds of interaction or a fixed table size. None has a carousel for asynchronous joiners. |
| **US 7,984,018** (point-to-multipoint sync) | Patent on synchronising many clients from one source. | Mechanism differs (not reviewed by a lawyer). Listed so that a reviewer can check it. |

## Transport-level prior art (whole-file)

- **TXQR**, **BC-UR** (Blockchain Commons, fountain-coded animated QR) and
  **libcimbar** (colour barcodes with fountain codes) send a whole file; a
  device always pays the full size. catchup-cast's hybrid raw slots borrow the
  carousel idea for empty devices, but the coded part pays only for the
  difference.
- **Broadcast data carousels** (DVB DSM-CC object carousel, ATSC): loop
  whole objects.

## What is new here (claimed)

1. A **multi-scale carousel schedule** for rateless IBLT. It interleaves
   octave-sized index ranges so every window of the broadcast contains
   symbols useful to every difference size.
2. **Per-pass salting plus joint peeling across epochs**: a receiver combines
   cells from different hash salts and different passes in one peeling
   decoder, so it never waits for a loop.
3. **Hybrid raw slots** that let one broadcast serve both nearly current
   receivers and empty ones without signalling.
4. A working **optical** (animated QR) implementation with a measured demo.

## What is not new

The IBLT and rateless IBLT codes; the index-mapping distribution (from riblt);
fountain-coded QR; data carousels; the general goal of broadcasting to
heterogeneous receivers (DeltaCast).

## Search gaps

Patent search was keyword-only. Chinese and Japanese literature was not
searched. An expert in network coding should review before any novelty claim
is made in public beyond "we did not find this".
