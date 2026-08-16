#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
bun src/main.ts prepare
exec openclaw gateway --bind loopback --port 18789
