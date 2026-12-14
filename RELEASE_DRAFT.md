# v0.1.0 (draft, not published)

First public research release of catchup-cast: one-way broadcast sync where
each receiver catches up in time proportional to how far behind it is.

**Highlights**
- Octave carousel schedule for rateless IBLT, with salted epochs and joint
  cross-epoch peeling: late joiners never wait for a loop.
- 2–3.5× the cells of a private one-to-one stream, against 10–75× more
  for looping a standard stream (n = 4000, d ≤ 200).
- Animated-QR transport (Base45) with a browser demo, a phone receiver and an
  optical self-test.
- Zero dependencies; Node ≥ 18 and modern browsers.

**Known limits:** past d ≈ n/3 re-sending is cheaper. An empty device costs ≈2× a
fountain re-send. There is no authentication. It has not been field-tested with many phones.

Install: `npm install github:developer-ishrafilkhan/catchup-cast#v0.1.0`

*npm publication and the GitHub release need the owner's approval.*
