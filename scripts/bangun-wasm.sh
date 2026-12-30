#!/bin/sh
# Membangun modul WASM ke web/public/wasm tanpa memasang Rust di komputer.
cd "$(dirname "$0")/.." && docker build --target wasm --output web/public/wasm .
