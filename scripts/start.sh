#!/usr/bin/env sh
set -eu
cd "$(dirname "$0")/.."
node scripts/configure.mjs
docker compose up --build
