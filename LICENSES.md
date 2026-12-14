# Licences and dependency review

| Component | Where | Licence | Notes |
|---|---|---|---|
| catchup-cast library and demo code | `src/`, `demo/*.js`, `bench/`, `test/` | Apache-2.0 | This project |
| Rateless IBLT index distribution (idea and formula) | `src/mapping.js` | MIT (riblt, Yang/Gilad/Alizadeh) | Reimplemented, not copied; credited in NOTICE |
| qrcode-generator 2.0.4 | `demo/vendor/qrcode.mjs` | MIT | Unmodified; sha512 checked against npm |
| jsQR 1.4.0 | `demo/vendor/jsQR.js` | Apache-2.0 | Unmodified; sha512 checked against npm; licence in `jsQR.LICENSE` |

The library has no runtime dependencies. Tests use only `node:test`.

**Patents:** US 7,984,018 (point-to-multipoint synchronisation) came up in the
prior-art search. Its mechanism looks different, but it has not been reviewed
by a lawyer. Do so before any commercial use.
