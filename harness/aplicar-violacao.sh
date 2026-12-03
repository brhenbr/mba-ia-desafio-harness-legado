#!/usr/bin/env bash
# Aplica (ou desfaz) um exemplo de violação das regras próprias, no formato do kit-gates/.
# Uso: bash harness/aplicar-violacao.sh <G11|G12|G13> [--desfazer]
# Depois de aplicar, rode: bash scripts/gates.sh   (deve falhar e listar a regra)
set -eu
AQUI=$(cd "$(dirname "$0")" && pwd)
RAIZ=$(cd "$AQUI/.." && pwd)
REGRA=${1:-}
ACAO=${2:-aplicar}
if [ -z "$REGRA" ]; then
  echo "Uso: bash harness/aplicar-violacao.sh <G11|G12|G13> [--desfazer]" >&2
  echo "Exemplos disponíveis:" >&2
  ls "$AQUI/violacoes" >&2
  exit 2
fi
DIR=$(ls -d "$AQUI/violacoes/$REGRA"-* 2>/dev/null | head -1 || true)
[ -n "$DIR" ] || { echo "Sem exemplo para $REGRA em harness/violacoes/" >&2; exit 2; }

( cd "$DIR/arquivos" && find . -type f -name '*.modelo' ) | while IFS= read -r modelo; do
  destino="$RAIZ/${modelo#./}"
  destino="${destino%.modelo}"
  if [ "$ACAO" = "--desfazer" ]; then
    rm -f "$destino"
    echo "removido: ${destino#$RAIZ/}"
  else
    mkdir -p "$(dirname "$destino")"
    cp "$DIR/arquivos/$modelo" "$destino"
    echo "criado: ${destino#$RAIZ/}"
  fi
done
