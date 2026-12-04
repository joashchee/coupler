#!/usr/bin/env bash
# Copies the part of the Painter engine Coupler's pictures reach into src/vendor/art-sprites, with ansiapps' packages' sync tool. The engine
# is ansiapps' own, Apache-2.0 here like Coupler (rule 5): the tool refuses a Painter whose package.json doesn't say so.
#   ansiapps-packages beside Coupler, or $ANSIAPPS_PACKAGES_DIR
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
exec_sync() { local pk="${ANSIAPPS_PACKAGES_DIR:-$root/../ansiapps-packages}"; [ -f "$pk/tools/sync.mjs" ] || { echo "no ansiapps-packages at $pk" >&2; exit 1; }; node "$pk/tools/sync.mjs" "$@" --dir "$root"; }
exec_sync coupler coupler-painter
