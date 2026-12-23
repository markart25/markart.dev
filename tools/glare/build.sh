#!/bin/sh
# tools/glare/build.sh — compiles glare's real Rust to WebAssembly for /glare/.
#
# Takes eye.rs and noise.rs from the glare repo as they are, cuts the Brain
# struct + impl out of its main.rs (the part between the "Everything that
# drives" comment and fn main), and builds them with src/lib.rs, the small
# browser wrapper. Output: glare/glare.wasm (committed, so the site itself
# still has no build step).
#
#   sudo pacman -S rust-wasm        # once: the wasm32-unknown-unknown target
#   tools/glare/build.sh            # GLARE=/path/to/glare if it isn't ../glare
set -eu
here=$(cd "$(dirname "$0")" && pwd)
root=$(cd "$here/../.." && pwd)
glare=${GLARE:-$root/../glare}

cp "$glare/src/eye.rs" "$glare/src/noise.rs" "$here/src/"
awk '/^\/\/\/ Everything that drives/ { on = 1 } /^fn main\(\)/ { on = 0 } on' "$glare/src/main.rs" > "$here/src/brain.rs"
grep -q 'fn update' "$here/src/brain.rs" || { echo "could not find Brain in $glare/src/main.rs" >&2; exit 1; }

cd "$here"
# the crash messages in it name the folder each crate was built from: /cargo, not a folder on this computer
RUSTFLAGS="--remap-path-prefix=${CARGO_HOME:-$HOME/.cargo}=/cargo" cargo build --release --target wasm32-unknown-unknown
cp target/wasm32-unknown-unknown/release/glare_web.wasm "$root/glare/glare.wasm"
ls -l "$root/glare/glare.wasm"
