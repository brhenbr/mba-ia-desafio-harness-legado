# ADR-0015: Remover dependência sem uso editando o lockfile, não com `npm uninstall`

- Status: Aceita
- Data: 2026-12-03

## Contexto
A G10 exige remover dependência declarada e sem uso: `lodash` em `api/` e `axios` em `web/` (o front usa `fetch`). O enunciado avisa que o `npm install` reescreve metadados dos `package-lock.json`, e existe um jeito de instalar que respeita o lockfile (`npm ci`).

## Problema
`npm uninstall lodash` funcionou, mas o diff do `package-lock.json` trouxe `"peer": true` em dezenas de pacotes que nada tinham a ver com a mudança. Isso polui o histórico, esconde o que mudou de verdade e arrisca divergir do lockfile que o avaliador usa.

## Opções
### A. `npm uninstall` e aceitar o ruído
- Prós: caminho oficial, uma linha.
- Contras: diff grande e irrelevante; mistura metadado de versão do npm com a mudança de dependência.

### B. Editar `package.json` e remover do lockfile só o pacote (e o que só ele puxava), conferindo com `npm ci` e `npm ls`
- Prós: diff mínimo (lodash: 7 linhas; axios: o pacote e as 26 dependências transitivas exclusivas dele); fácil de revisar.
- Contras: edição manual do lockfile; precisa de verificação.

### C. Manter a dependência e silenciar o gate
- Contras: proibido pelo enunciado ("corrigidas, não escondidas").

## Decisão
**Opção B**, com a verificação como parte do procedimento: depois da edição, `npm ci` (que falha se o lock e o `package.json` divergem) e `npm ls` (que acusa pacote faltando ou sobrando) rodaram limpos nas duas pastas.

## Consequências
- O diff mostra só a remoção. `npm ci` continua determinístico.
- Como o `up.sh` e o `gates.sh` só usam `npm ci`, nenhum comando do harness reescreve lockfile.
