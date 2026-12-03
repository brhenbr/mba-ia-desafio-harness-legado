#!/usr/bin/env bash
# Prova que as regras próprias (G11, G12, G13) continuam barrando: aplica o exemplo de violação de cada uma,
# roda só aquela regra, confere a linha "ID arquivo" na lista final e desfaz. Uso: bash harness/verificar-regras-proprias.sh
# Rode depois de mexer em eslint.config.mjs, .dependency-cruiser.cjs ou scripts/lib/gates.mjs (uma opção errada
# desliga uma regra sem aviso: foi o que aconteceu com G6, G7 e G13 na primeira versão, ver docs/incidentes.md).
set -u
AQUI=$(cd "$(dirname "$0")" && pwd)
RAIZ=$(cd "$AQUI/.." && pwd)
FALHAS=0

for dir in "$AQUI"/violacoes/G*-*/; do
  regra=$(grep -E '^regra=' "$dir/manifesto" | cut -d= -f2 | tr -d '\r')
  cita=$(grep -E '^cita=' "$dir/manifesto" | cut -d= -f2- | tr -d '\r')
  bash "$AQUI/aplicar-violacao.sh" "$regra" > /dev/null
  saida=$(cd "$RAIZ" && bash scripts/gates.sh --sem-instalar --regra "$regra" 2>&1)
  status=$?
  bash "$AQUI/aplicar-violacao.sh" "$regra" --desfazer > /dev/null

  achou=1
  IFS='|' read -ra arquivos <<< "$cita"
  for arq in "${arquivos[@]}"; do
    echo "$saida" | grep -E "^$regra .*$arq" > /dev/null || achou=0
  done
  if [ "$status" -ne 0 ] && [ "$achou" -eq 1 ]; then
    echo "$regra ... barrada ($cita)"
  else
    echo "$regra ... NÃO BARRADA (status $status, esperava $cita)"
    FALHAS=$((FALHAS + 1))
  fi
done

[ "$FALHAS" -eq 0 ] && echo "Regras próprias ok." || { echo "$FALHAS regra(s) com lacuna."; exit 1; }
