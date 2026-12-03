#!/usr/bin/env bash
# Derruba só o que a subida desta cópia iniciou. Uso: bash scripts/down.sh [--limpar]
#   --limpar  apaga também o banco (volume) e os anexos desta cópia
exec node "$(dirname "$0")/lib/down.mjs" "$@"
