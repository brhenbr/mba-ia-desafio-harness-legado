# Checklist de aceite com evidências

Cada critério do enunciado, o que o comprova e onde está o resultado. Verificado em **Linux (WSL, Ubuntu 24.04, Node 24, Docker 29)**, em clone novo do fork, seguindo o "Fluxo do avaliador" do `ENUNCIADO.md`. O Windows serviu para desenvolver; o fluxo completo foi repetido em Linux (e foi lá que apareceu o incidente 6).

## Ambiente

| Critério | Evidência |
|---|---|
| Em clone limpo, `bash scripts/up.sh` deixa API, worker e front no ar, com banco migrado e seed, e informa endereços, banco e pasta de anexos | Clone novo: ~55 s (inclui `npm ci` nas 3 pastas). Saída: `Front http://localhost:5173`, `API http://localhost:4000`, `Banco postgresql://balcao:balcao@127.0.0.1:5432/balcao`, `Anexos <cópia>/.balcao/anexos`. `git status` limpo depois |
| Subir de novo sem derrubar funciona; contas entram | 2ª execução: encerra api, worker e web anteriores, **mesmas portas**, seed sem erro, login do cliente devolve token. 3 processos node por cópia (sem duplicatas) |
| Duas worktrees ao mesmo tempo, portas/banco/anexos diferentes; login pelo front nas duas; chamado de uma não aparece na outra; cada uma tria os seus | A: 4000/5173/5432 · B: 4001/5174/5433, projetos Compose `balcao-copia-a-…` e `balcao-copia-b-…`. "Fatura em dobro, urgente" na A: `done billing/urgent` em 5 s; anexo `.txt` só na pasta da A (1 vs 0); a B responde 404 ao chamado da A; chamado da B: `done account/high` |
| Derrubar uma cópia encerra o que a subida dela iniciou e não afeta a outra | `down.sh` na B: encerra api, worker e web e remove o contêiner da B; a A segue em `/api/health`; subir a B de novo: sem erro; derrubar as duas: 0 processos e 0 contêineres sobrando |
| Caixa-preta do **repositório base** passa nas duas cópias, sem chave de IA | `git clone devfullcycle/mba-ia-desafio-harness-legado base-oficial` → `npm ci` → `API_URL=<A>` **51/51**, `API_URL=<B>` **51/51** |

## Gates

| Critério | Evidência |
|---|---|
| O comando de gates passa na `main` | `bash scripts/gates.sh`: G1 a G13 ok, ~26 s em Linux |
| Cada violação plantada é barrada, com linha `ID arquivo` | `kit-gates/verificar.sh`: **19/19 barradas** (Windows, worktree limpa; Linux: ver abaixo). Formas alternativas testadas à parte: ciclo só de tipo, `process.env` por desestruturação/`['env']`/`globalThis`, `import()` dinâmico, `export … from`, `import type OpenAI` |
| Roda todas as verificações antes de sair | O orquestrador executa as 6 etapas sempre e imprime a lista no fim; `GX` se uma ferramenta falhar sem resultado |
| Nenhuma violação escondida | `git grep -E "eslint-disable|@ts-ignore|@ts-expect-error|@ts-nocheck" -- api/src web/src` → 0. Nenhum `ignores` ou `exclude` de arquivo de `api/src`/`web/src` nas configurações; só `config/` é isento (G5 e G12) |
| ≥ 2 regras próprias com motivação e exemplo versionado | G11, G12, G13 ([ADR-0012](adr/0012-regras-proprias.md)); exemplos em `harness/violacoes/`; `bash harness/verificar-regras-proprias.sh` → 3 barradas |
| Hook bloqueia erro de tipo e variável sem uso; configuração mostra tipo e lint | Linux: `commit 1 rc=1` com `G1 api/src/services/teste-hook.ts`; `commit 2 rc=1` com `G2 api/src/services/teste-hook.ts`. `.githooks/pre-commit` chama `gates.sh --rapido` (tipos, lint, arquitetura). Ativo após o `up.sh` (`core.hooksPath=.githooks`) |

## Documentação e registro

| Critério | Evidência |
|---|---|
| `AGENTS.md` com ≤ 60 linhas, com subir/derrubar/gates, contas, camadas e onde está o detalhe | `wc -l AGENTS.md` → 48 |
| `CLAUDE.md` aponta para o `AGENTS.md` | `CLAUDE.md` tem `@AGENTS.md` |
| Todo comando e caminho citado no `AGENTS.md` existe e funciona | `scripts/up.sh`, `down.sh`, `gates.sh` (com `--rapido` e `--regra`), `api` `npm test`, `blackbox` `npm ci`/`npm test` (placeholder explicado), `kit-gates/verificar.sh`; pastas `docs/adr/`, `docs/arquitetura/`, `harness/`, `kit-gates/`; arquivos `README.md`, `docs/incidentes.md`, `docs/manual-do-usuario.md` |
| Registro de incidentes com ≥ 3 entradas e hash de commit de harness | 6 incidentes em [`incidentes.md`](incidentes.md); cada hash existe no histórico e mexe em scripts, configuração de gates, hooks ou documentação para agentes |
| README com as seções do Entregável | Como rodar · Contas da seed · Gates (regras, ferramenta, exemplo das regras próprias) · Decisões · link do registro de incidentes |
| Pastas e entradas fixas no lugar | `ls -d api/src/config api/src/domain api/src/http api/src/services api/src/repositories api/src/integrations api/src/main.ts api/src/jobs/triage-worker.ts web/src web/src/main.tsx` → todos existem |

## O que não mudou

- A API HTTP: a caixa-preta do base passa 51/51 (a linha de base, no Windows, era 49/51 por causa do `/tmp/balcao/uploads`).
- Contas da seed, IA em `fake` por padrão (sem chave), worker como processo separado, stack (Express, Prisma, Postgres, React, Vite).
