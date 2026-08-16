#!/bin/sh
set -eu
if command -v systemctl >/dev/null 2>&1; then
  systemctl stop openclaw-gateway 2>/dev/null || true
fi
