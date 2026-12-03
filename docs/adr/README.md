# Registro de decisões arquiteturais (ADR)

Formato de cada ADR: **Contexto**, **Problema**, **Opções** (até 3, com prós e contras), **Decisão** (e por quê) e **Consequências**.
Status possíveis: Proposta · Aceita · Substituída por ADR-NNNN.

| # | Decisão | Status |
|---|---|---|
| [0001](0001-orquestracao-em-node.md) | Scripts de subida, derrubada e gates em Node, com wrappers Bash | Aceita |
| [0002](0002-isolamento-por-copia.md) | Um Postgres por cópia (projeto do Compose), em vez de um banco compartilhado | Aceita |
| [0003](0003-estado-da-copia-e-portas.md) | Estado da cópia em `.balcao/` e portas dinâmicas | Aceita |
| [0004](0004-configuracao-centralizada.md) | Configuração só em `config/`, injetada por construtor | Aceita |
| [0005](0005-composition-root.md) | Composition root fora de `http/` | Aceita |
| [0006](0006-erros-de-dominio.md) | Erros de domínio sem status HTTP | Aceita |
| [0007](0007-ferramentas-de-gate.md) | Ferramentas de gate: tsc, ESLint, dependency-cruiser, knip, Vitest | Aceita |
| [0008](0008-pacote-raiz-de-ferramentas-e-saida-dos-gates.md) | Ferramentas num pacote raiz e formato único de saída dos gates | Aceita |
| [0009](0009-tipos-do-front.md) | Tipos duplicados no front em vez de pacote compartilhado | Aceita |
| [0010](0010-seed-idempotente.md) | Seed idempotente por `upsert` com IDs fixos | Aceita |
| [0011](0011-hook-de-pre-commit.md) | Hook de pre-commit versionado, ativado pela subida | Aceita |
| [0012](0012-regras-proprias.md) | Regras próprias G11, G12 e G13 | Aceita |
| [0013](0013-npm-ci-e-prisma-generate-explicito.md) | `npm ci` e `prisma generate` explícitos | Aceita |
| [0014](0014-agents-md-como-indice.md) | `AGENTS.md` como índice, `CLAUDE.md` como ponteiro | Aceita |
| [0015](0015-remover-dependencia-editando-o-lockfile.md) | Remover dependência sem uso editando o lockfile, não com `npm uninstall` | Aceita |
| [0016](0016-usuario-autenticado-em-res-locals.md) | Usuário autenticado em `res.locals`, não em `req.user` por `any` | Aceita |
| [0017](0017-fim-de-linha-lf.md) | Fim de linha LF garantido por `.gitattributes` | Aceita |

Template em [`_modelo.md`](_modelo.md).
