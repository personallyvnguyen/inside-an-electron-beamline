# live/: Pocketbeam, our tracker

A small particle tracker of this beamline, written from the physics. It is not RF-Track, which stays the reference.
[USE.md](USE.md) shows how a page calls it and what it leaves out, [REVIEWS.md](REVIEWS.md) the faults found and still open.

| File | What it does |
|---|---|
| `rust/src/track.rs` | the tracker: zone 1 step by step in time, then zone 2 |
| `rust/src/line.rs` | the beamline: places and fields; `maps.bin` holds the field maps, packed by `rust/make_maps.py` |
| `rust/src/bunch.rs`, `space.rs`, `knobs.rs` | the electrons at the cathode, their own field, the settings |
| `rust/src/capi.rs`, `main.rs` | the way in from a browser and from Python, and the command line |
| `fast_twin.wasm`, `fast_twin_plain.wasm` | built from `rust/` by `build.sh`, with and without vector instructions: build them again after a change |
| `live.js`, `worker.js` | the tracker in a page |
| `start.js` | the electrons at the cathode for a laser spot that is not evenly filled |
| `python/fast_twin.py` | the tracker from Python |

```bash
cd awa_twin_apps/web_demo/shared/live/rust && cargo test --release     # needs Rust, https://rustup.rs
```
