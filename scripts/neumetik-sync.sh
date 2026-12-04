#!/usr/bin/env bash
# Copies Neumetik MIDI (neumetik-midi, MIT) from ansiapps' packages into Coupler's copy,
# src-tauri/vendor/neumetik-midi (its README stays Coupler's), with their sync tool, which copies only what its grants.toml gives Coupler.
# Then shows what changed and runs the crate's tests; commit it yourself.
#   ansiapps-packages beside Coupler, or $ANSIAPPS_PACKAGES_DIR
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
exec_sync() { local pk="${ANSIAPPS_PACKAGES_DIR:-$root/../ansiapps-packages}"; [ -f "$pk/tools/sync.mjs" ] || { echo "no ansiapps-packages at $pk" >&2; exit 1; }; node "$pk/tools/sync.mjs" "$@" --dir "$root"; }
exec_sync coupler coupler-midi
cd "$root"
git status --short -- src-tauri/vendor/neumetik-midi ansiapps-packages.lock.json
cargo test --quiet --manifest-path src-tauri/vendor/neumetik-midi/Cargo.toml --target-dir src-tauri/target
