#!/usr/bin/env bash
# Sobe o Balcão inteiro desta cópia do repositório (API, worker, front, banco migrado e seed).
# Pode rodar quantas vezes for preciso. Uso: bash scripts/up.sh
exec node "$(dirname "$0")/lib/up.mjs" "$@"
