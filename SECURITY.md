# Security

catchup-cast is a **synchronisation** code, not a security protocol.

## What it does not protect against

- **No authentication.** Anyone who can show frames to a receiver (a QR on a
  screen, a poster) can send it a list. Sign the list at the application layer
  (for example, put a signature item in the set and check it after `done`), or
  only accept a broadcast id you expect.
- **Non-cryptographic hashing (murmur3).** An attacker who controls items can
  craft collisions to make decoding fail or loop longer (denial of service).
  The 64-bit digest makes an *undetected wrong result* from random errors very
  unlikely, but not from a deliberate attacker.
- **No confidentiality.** Anyone in view of the screen can read the whole list.
  Encrypt items if they are secret, but note that the digest and cell counts still
  reveal the list size.
- **The demo stores the receiver's copy in `localStorage`** on the phone
  ("Forget my copy" clears it). Nothing is sent to a server; the demo has no
  network calls apart from loading the page.

## Hardening already in place

Frames carry a CRC32 and strict length and field checks. Malformed frames are
counted and ignored, never thrown (fuzz-tested with 302 damaged frames).
Items longer than the broadcast's symbol size are dropped.

## Reporting

Please open a GitHub issue for non-sensitive problems. For something sensitive,
use GitHub's "Report a vulnerability" (private advisory) on the repository.
