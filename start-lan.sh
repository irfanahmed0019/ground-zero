#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/lan-server"
if [ ! -d node_modules ]; then
  npm install
fi
npm start
