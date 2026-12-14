# Contributing

Issues and pull requests are welcome.

```sh
npm test                      # 20 unit tests, ~3 s
node bench/bench.js --quick   # check you didn't regress cost
python3 -m http.server 8000   # demo at http://localhost:8000/demo/
```

Guidelines:

- Keep the library dependency-free and runnable in browsers without a bundler.
- Any change to `src/mapping.js`, `src/schedule.js` or `src/frame.js` changes
  the wire format. Bump the frame version byte and say so in the PR.
- Performance claims need a benchmark row in `bench/bench.js` and an update to
  EXPERIMENTS.md, including results that came out worse.
- Third-party code goes in `demo/vendor/` with its licence and an integrity note
  in `demo/vendor/README.md`.

By contributing you agree your work is licensed under Apache-2.0.
