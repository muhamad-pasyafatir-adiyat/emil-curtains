#!/bin/sh
# Menjalankan semua uji Rust di dalam Docker.
cd "$(dirname "$0")/.." && mkdir -p .cache-rust && docker run --rm -u "$(id -u):$(id -g)" \
  -v "$PWD":/w -w /w -e CARGO_HOME=/w/.cache-rust rust:1-bookworm cargo test --workspace "$@"
