#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
if ! command -v node >/dev/null; then
  teclea_node_bin="$HOME/.local/share/teclea-runtime/node-v24.22.2-linux-x64/bin"
  if [[ -x "$teclea_node_bin/node" ]]; then
    export PATH="$teclea_node_bin:$PATH"
  else
    echo 'Necesitas Node.js 22.13+ para esta versión. Lee README.md.' >&2
    exit 1
  fi
fi
if [[ ! -d node_modules || ! -f dist/server/wrangler.json ]]; then
  echo 'Primero prepara el proyecto siguiendo README.md (npm ci y npm run build).' >&2
  exit 1
fi
exec npm start -- --port "${TECLEA_PORT:-8766}" "$@"
