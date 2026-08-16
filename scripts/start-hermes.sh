#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
bun src/main.ts prepare
docker compose -f deploy/docker-compose.hermes.yml up -d
docker compose -f deploy/docker-compose.hermes.yml ps
