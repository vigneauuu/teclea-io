#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"

if ! command -v node >/dev/null; then
  echo 'Necesitas Node.js 22.13+ para ejecutar Teclea.io. Consulta README.md.' >&2
  exit 1
fi

exec npm start -- --port "${TECLEA_PORT:-8766}" "$@"
