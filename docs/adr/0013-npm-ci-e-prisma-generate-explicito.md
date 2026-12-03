# ADR-0013: `npm ci` e `prisma generate` explícitos

- Status: Aceita
- Data: 2026-12-03

## Contexto
Medido na linha de base: o npm 11.16 mostra `allow-scripts: 4 packages have install scripts not yet covered` e **não executa** os scripts de instalação de `@prisma/client`, `@prisma/engines`, `prisma` e `esbuild`. O resultado: `node_modules/.prisma/client` contém só o stub, sem os modelos, e a API não compila contra o Prisma Client. Além disso, o enunciado avisa que `npm install` pode reescrever metadados dos `package-lock.json`.

## Problema
Um clone limpo precisa subir sem passo extra, em qualquer versão do npm (a do avaliador é desconhecida: pode rodar scripts, pode não rodar). E a instalação não pode sujar o `git status` (o kit de gates se recusa a rodar com pendências).

## Opções
### A. `npm install` + confiar nos scripts de instalação
- Prós: o que o README antigo fazia.
- Contras: falha no npm 11 (client não gerado); reescreve lockfile.

### B. `npm ci` + `npx prisma generate` explícito na subida
- Prós: independente de a versão do npm executar ou não scripts; `npm ci` respeita o lockfile e não o altera; gerar o client é rápido e idempotente.
- Contras: um passo a mais na subida (segundos).

### C. Aprovar os scripts via `npm approve-scripts` / `allowScripts` no `package.json`
- Prós: resolve para o npm 11.
- Contras: depende de recurso de uma versão específica do npm; não cobre versões antigas; mexe no `package.json` dos pacotes.

## Decisão
**Opção B.** A subida roda `npm ci` em `api/`, `web/` e na raiz (ferramentas), depois `npx prisma generate` em `api/`. Nada de `npm install`. O `esbuild` (usado por tsx e Vitest) traz o binário da plataforma como dependência opcional, então funciona sem o postinstall.

## Consequências
- Subida determinística, lockfiles intocados (`git status` limpo).
- Se o avaliador usa Node 22 com npm 10, o `npm ci` roda os scripts e o `prisma generate` apenas confirma que está atualizado.
- Registrado como incidente (ver `docs/incidentes.md`): o primeiro `tsc` depois de um `npm ci` falharia sem esse passo.
