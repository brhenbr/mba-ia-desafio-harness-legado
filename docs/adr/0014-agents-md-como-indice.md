# ADR-0014: `AGENTS.md` como índice, `CLAUDE.md` como ponteiro

- Status: Aceita
- Data: 2026-12-03

## Contexto
O `CLAUDE.md` atual tem ~100 linhas de regras e **várias estão erradas** (cita `npm run migrate`, `controllers/`, `app.ts`, `api/tests/`, manda usar `any`, `kill -9`, `console.log`). O agente lê o arquivo de instruções ao abrir a sessão e confia nele. O enunciado exige `AGENTS.md` com **no máximo 60 linhas** como índice; `CLAUDE.md` deve apontar para ele.

## Problema
Um arquivo de instruções que tenta conter tudo desatualiza, mente e gasta contexto. Ao mesmo tempo, sem detalhe nenhum o agente erra na primeira tentativa.

## Opções
### A. `AGENTS.md` grande, com todas as regras
- Prós: um lugar só.
- Contras: estoura 60 linhas; desatualiza; contexto carregado sempre.

### B. `AGENTS.md` enxuto (índice) + documentos de detalhe (`docs/`) carregados só quando preciso (progressive disclosure); `CLAUDE.md` com uma linha que aponta para o `AGENTS.md`
- Prós: o essencial (subir, derrubar, gates, contas, camadas) cabe em 60 linhas; o detalhe vive perto de quem o mantém; regras importantes são **gates**, não texto.
- Contras: o agente precisa seguir o ponteiro quando quiser mais; exige disciplina para não inflar o índice.

### C. Apagar o `CLAUDE.md`
- Prós: sem duplicação.
- Contras: o Claude Code procura o `CLAUDE.md`; sem ele não chegaria ao `AGENTS.md`.

## Decisão
**Opção B.** `AGENTS.md`: como subir/derrubar/rodar gates, contas da seed, regras de camada, onde está o detalhe. Todo comando e caminho citado é verificado por execução durante a entrega. `CLAUDE.md`: aponta para `AGENTS.md` (o import `@AGENTS.md` do Claude Code faz o conteúdo ser carregado).

## Consequências
- Regra que precisa ser cumprida com 100% de certeza vira gate (camadas, `process.env`, endereço fixo); texto só orienta.
- Cada incidente novo pergunta primeiro "dá para virar gate?"; só depois "dá para virar uma linha no `AGENTS.md`?".
- O `AGENTS.md` tem de ficar ≤ 60 linhas: ao adicionar algo, tira-se outra coisa ou move-se o detalhe para `docs/`.
