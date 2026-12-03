# ADR-0011: Hook de pre-commit versionado, ativado pela subida

- Status: Aceita
- Data: 2026-12-03

## Contexto
O enunciado exige um hook do Git que rode gates antes de cada commit e bloqueie quando falham (no mínimo tipo e lint). Num clone novo, o hook deve estar ativo **depois do comando de subida, sem nenhum passo extra**. Pastas dentro de `.git/hooks/` não são versionadas.

## Problema
Como entregar um hook que (1) vem no clone, (2) é ativado automaticamente pela subida, (3) vale também para as worktrees e (4) roda rápido o bastante para não ser contornado.

## Opções
### A. Copiar o hook para `.git/hooks/pre-commit` na subida
- Prós: padrão do Git.
- Contras: em worktrees, `.git` é um arquivo (não pasta) e os hooks ficam no repositório principal compartilhado; cópia fica defasada se o hook mudar; difícil de revisar.

### B. Hook versionado em `.githooks/pre-commit` e `git config core.hooksPath .githooks`, definido pela subida
- Prós: o hook é código revisável no repositório; `core.hooksPath` relativo vale para o repositório e todas as worktrees; qualquer mudança no hook vale na hora; um `git config` idempotente.
- Contras: depende da subida ter rodado (exigência do próprio enunciado); `core.hooksPath` é configuração local e não vem no clone.

### C. Ferramenta de terceiros (husky, lefthook)
- Prós: ecossistema.
- Contras: dependência nova; husky instala via script do npm (que o npm 11 não executa sozinho, ver ADR-0013); mais uma peça sem necessidade.

## Decisão
**Opção B.** `scripts/up.sh` roda `git config core.hooksPath .githooks`. O hook `.githooks/pre-commit` chama `bash scripts/gates.sh --rapido`, que roda **tipos (G1), lint (G2, G5, G11, G12) e arquitetura (G4, G6–G9, G13)** e deixa testes (G3) e código morto (G10) para o comando completo. Se as ferramentas não estiverem instaladas (nunca subiu), o hook instala via `npm ci`.

## Consequências
- O commit com erro de tipo ou variável sem uso é bloqueado, e a saída mostra a lista `ID arquivo`.
- `git commit --no-verify` continua possível (decisão de quem comita); a proteção "de verdade" é o comando completo de gates, que o `AGENTS.md` manda rodar antes de concluir.
- A configuração do hook mostra, em texto simples, quais gates ele roda.
