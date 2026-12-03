#!/usr/bin/env bash
# Gates do Balcão. Uso: bash scripts/gates.sh [--rapido] [--regra G4 ...] [--sem-instalar]
exec node "$(dirname "$0")/lib/gates.mjs" "$@"
