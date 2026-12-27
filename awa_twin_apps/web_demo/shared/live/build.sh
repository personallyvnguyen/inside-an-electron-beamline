#!/bin/sh
# Builds the tracker: fast_twin.wasm (with vectors) and fast_twin_plain.wasm (without) here, and the native library for
# python/. Needs Rust with the wasm32-unknown-unknown target.
set -eu
cd "$(dirname "$0")/rust"
T="${CARGO_TARGET_DIR:-$PWD/target}"
RUSTFLAGS="-C target-feature=+simd128" cargo build --release --lib --target wasm32-unknown-unknown
cp "$T/wasm32-unknown-unknown/release/fast_twin.wasm" ../fast_twin.wasm
RUSTFLAGS="" cargo build --release --lib --target wasm32-unknown-unknown
cp "$T/wasm32-unknown-unknown/release/fast_twin.wasm" ../fast_twin_plain.wasm
cargo build --release
