# AGENTS.md

Balcão: central de chamados. `api/` (Express + Prisma + worker de triagem), `web/` (React + Vite),
`blackbox/` (testes da API de fora). Este arquivo é só o índice; o detalhe está em `docs/`.

## Comandos (da raiz da cópia; precisa de Node >= 22, Docker e Git)
- Subir tudo: `bash scripts/up.sh`. API, worker, front, banco migrado e seed. Pode repetir sem derrubar.
  Imprime os endereços, o banco e a pasta de anexos **desta cópia**. Também ativa o hook de commit.
- Derrubar: `bash scripts/down.sh` (só esta cópia). Com `--limpar` apaga banco e anexos.
- Gates: `bash scripts/gates.sh` (lista final `ID arquivo`; sai com erro se algo falhar).
  `--rapido` pula testes e código morto; `--regra G4` roda só uma regra. Detalhe das regras: README.
- Testes unitários: `cd api && npm test`. Caixa-preta: `cd blackbox && npm ci && API_URL=<API desta cópia> npm test`
  (use a URL que o `up.sh` imprimiu).

## Cada cópia (worktree) é isolada
Portas livres, Postgres próprio, pasta de anexos e worker próprios; estado em `.balcao/` (ignorado pelo Git).
Nunca escreva porta, host ou pasta fixos no código: tudo vem de `api/src/config/` e `web/src/config/`.

## Contas da seed
admin `admin@balcao.dev` / `Admin@123` · atendente `agente@balcao.dev` / `Agente@123` · cliente `cliente@balcao.dev` / `Cliente@123`

## Camadas da API (cada regra é um gate)
`main.ts` / `jobs/triage-worker.ts` → `container.ts` → `http/` · `services/` · `repositories/` · `integrations/` → `domain/`
- `http/` não importa `repositories/` nem `@prisma/client` (G4). Só fala com `services/`.
- `services/` não importa `express`, `multer` nem `http/`, nem só de tipo (G6). Erros são `AppError` (`domain/errors.ts`).
- `@prisma/client` só em `repositories/` (G13). O pacote `openai` só em `integrations/` (G7).
- `process.env` só em `api/src/config/`; `import.meta.env` só em `web/src/config/` (G5). Sem endereço fixo fora de `config/` (G12).
- `web/` nunca importa `api/` (G8). Sem import circular (G9). Sem código morto (G10).
- Lint sem `any` e sem variável ou import sem uso (G2). Sem erro de tipo (G1). Testes unitários ao lado do código, `*.test.ts` (G3).

## Regras de trabalho
- Antes de dar por concluído: `bash scripts/gates.sh` verde e, se tocou a API, a caixa-preta passando.
- A API HTTP é o contrato (rotas, corpos, status, códigos de erro). Não mude comportamento: nenhuma feature nova.
- Corrija a violação; nunca esconda: sem `eslint-disable`, `@ts-ignore`, `@ts-expect-error`, `@ts-nocheck` (G11)
  e sem excluir arquivo de `api/src` ou `web/src` das ferramentas.
- Mexeu na configuração de uma ferramenta de gate? Rode `bash kit-gates/verificar.sh . "bash scripts/gates.sh"`
  (opção errada desliga uma regra sem aviso).
- Instale com `npm ci` (nunca `npm install`, que reescreve o lockfile). Dependência nova: pergunte antes.
- O hook de commit roda tipos, lint e arquitetura. Nunca use `--no-verify`.
- Arquivos em LF (`git ls-files --eol` não pode mostrar `w/crlf`). Edição em lote por script deve falhar quando o trecho não casar.
- Script de ambiente: valide também em Linux/WSL antes de entregar (o Windows esconde diferenças, ex.: nome de processo).
- Se o push for recusado por privacidade de e-mail, use o e-mail `noreply` do GitHub em `git config user.email`.
- Erro seu que o harness poderia ter evitado: registre em `docs/incidentes.md` e mude o harness (gate, script ou doc).

## Onde está o detalhe
- `README.md`: visão geral, gates e decisões · `docs/incidentes.md`: erros de agente e o que mudou
- `docs/adr/`: decisões (por quê) · `docs/arquitetura/`: C4 e diagramas de sequência · `docs/manual-do-usuario.md`
- `harness/`: regras próprias (G11 a G13) e exemplos de violação · `kit-gates/`: kit que testa os gates
