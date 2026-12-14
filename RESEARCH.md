# Research log

## Brief

Build a new, demonstrable technology that runs in a browser, that people can
interact with live, and that others can install. It must be checked against
prior art and supported by measurements rather than claims.

## Problem space surveyed

Syncing data to devices that are **offline, air-gapped or only reachable one
way**. Typical cases are field teams, clinics, classrooms, kiosks, hardware
wallets and events without Wi-Fi. Existing tools fall into two families:

1. **Whole-file one-way transfer** (animated QR with fountain codes: TXQR,
   BC-UR, libcimbar; broadcast data carousels in DVB/ATSC). Cost is always the
   full file, however small the change.
2. **Two-way reconciliation** (rsync, IBLT, rateless IBLT, CRDT sync). These
   are efficient, but each pair needs a back-channel or at least a private
   stream that starts together.

The gap is in between: **one sender, many receivers with different stale
copies, no back-channel, receivers that join at arbitrary times.**

## Concepts generated (12)

| # | Concept | Novel? | Demo-able live? | Verdict |
|---|---|---|---|---|
| 1 | **Feedback-free broadcast reconciliation**: a looping stream where each receiver's cost is proportional to its own difference | Yes. No carousel schedule for rateless IBLT was found (see PRIOR_ART) | Yes: screen to phones via QR | **Chosen** |
| 2 | CRDT state sync over animated QR | Low (CRDT sync is well studied; the transport is not new) | Yes | Rejected: incremental |
| 3 | Rateless IBLT for git-style object sync | Low (riblt authors already target this) | Weak | Rejected |
| 4 | Audio-modem set sync (ultrasonic) | Transport only | Yes, but unreliable in rooms | Folded in as future transport (#1 is transport-agnostic) |
| 5 | Private set difference (PSI-style) for contact lists | Crowded field | Hard to show | Rejected |
| 6 | Compressed version vectors ("Bloom clocks") | Prior work exists | No | Rejected |
| 7 | Learned hash mappings to shrink IBLT overhead | Speculative, small gains | No | Rejected |
| 8 | Printed "reconciliation sheet" (static paper code that any copy can diff against) | Interesting but a special case of #1 with one frame budget | Yes | Kept as a ROADMAP item |
| 9 | Gossip mesh with rateless coding between phones | Partly known (network coding gossip) | Needs many devices | Rejected for now |
| 10 | LoRa/satellite catch-up broadcast | Same core as #1, different medium | No (hardware) | Use case for #1 |
| 11 | Content-defined chunk reconciliation for big files | Known (rsync, CDC, casync) | Weak | Rejected |
| 12 | Proof that a device is current (signed digest beacons) | Small, known pieces | Yes | Kept as SECURITY/ROADMAP item |

## Selection evidence

Concept 1 was chosen because:

- **Gap:** there are papers on one-way broadcast reconciliation with a
  *known* bound on the difference (polynomial methods) and on multi-party IBLT
  broadcast. Nothing was found on late joiners, looping or schedule design for
  *rateless* IBLT. See [PRIOR_ART.md](PRIOR_ART.md).
- **Measurable:** it has a clear baseline (loop the riblt stream; re-send everything)
  and a clear lower bound (a private riblt stream).
- **Live demo:** one laptop screen and several phones. The difference is
  visible: the nearly current phone finishes in a second, the empty one takes
  half a minute.

## Hypothesis and how it could have failed

> *H1:* there is a broadcast schedule for which a receiver with difference d,
> joining at any time, decodes after O(d) cells (for practical d ≪ n), with a
> constant within a small factor of the private stream.

**Disproof experiment:** measure cells-to-decode against d over random join
times, comparing against a looped riblt stream and the private-stream optimum.
H1 fails if the cost grows faster than linearly, or if the ratio to the
optimum is not bounded by a small constant.

**Outcome:** H1 holds over the tested range. The cost per difference element
is 3–7 cells for the carousel (Python simulation, d = 1…256, 0 failures) and
2–3.5× the private optimum in the JS implementation for d = 2…800. The looped
stream needs 10–75× more cells for d ≤ 200. H1 *fails* for d ≳ n/3, where plain
re-sending wins. This is documented as a limitation, not hidden. See
[EXPERIMENTS.md](EXPERIMENTS.md).
