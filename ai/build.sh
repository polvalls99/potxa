#!/bin/sh
# pip install ziglang
cd "$(dirname "$0")" && python3 -m ziglang cc --target=wasm32-freestanding -O3 -ffast-math -msimd128 -mbulk-memory -fno-builtin-memset -nostdlib -Wl,--no-entry -Wl,--export-memory -Wl,-z,stack-size=65536 -o cards.wasm net.c && ls -la cards.wasm
