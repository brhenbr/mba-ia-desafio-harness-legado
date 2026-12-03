# Diário de bordo

Relato cronológico do que foi feito, com os comandos e as saídas que importam. Serve de material de estudo: cada entrada aponta para a história do [backlog](01-backlog.md) e para os [ADRs](adr/README.md) relacionados.

Ambiente de desenvolvimento: Windows 10 + Git Bash, Node 24, npm 11, Docker Desktop. Ambiente-alvo (avaliador): Linux/macOS, Node LTS, Docker, Git. Por isso a verificação final acontece em WSL.

---

## H00: Planejamento (2026-12-03)

**O que foi feito**
1. Leitura de `README.md`, `ENUNCIADO.md`, `CLAUDE.md` e de todo o código de `api/` e `web/`.
2. `origin` do repositório trocado para o fork `brhenbr/mba-ia-desafio-harness-legado`.
3. Docker Desktop estava parado; iniciado.
4. **Linha de base** (antes de qualquer mudança):
   - `npm ci` em `api/`, `web/`, `blackbox/`: ok.
   - Descoberta: o npm 11 **não executa** scripts de instalação, então o Prisma Client não foi gerado (stub em `node_modules/.prisma/client`). Foi preciso `npx prisma generate` à mão. → ADR-0013.
   - `docker compose up -d`, `npx prisma migrate deploy`, `npm run seed`: ok.
   - `tsc --noEmit` em `api/`: sem erros.
   - API e worker no ar; caixa-preta: **49/51**. As 2 falhas são de download de anexo no Windows (`path must be absolute or specify root to res.sendFile`, porque o padrão `/tmp/balcao/uploads` não é absoluto no Windows).
5. Escritos: escopo e estratégia, backlog e ADRs 0001 a 0014.

**Observações**
- O `CLAUDE.md` atual não pode ser seguido: cita comandos e pastas que não existem. Foi tratado como "documentação que mente".
- `tsc` passa hoje, então a G1 só vai acender se a refatoração quebrar algo.

**Commit**: `H00: escopo, estratégia, backlog e ADRs`

---

## H01 a H04: Gates, as regras primeiro (2026-12-03)

**O que foi feito**
- Pacote de ferramentas na raiz (`package.json`, não é workspace): ESLint 10, typescript-eslint, dependency-cruiser 18, knip 6 (ADR-0008).
- `eslint.config.mjs` + plugin local `harness/eslint/plugin.mjs` (regras G5 e G12).
- `.dependency-cruiser.cjs` com G4, G6, G7, G8, G9 e G13.
- `api/knip.json` e `web/knip.json` (G10).
- Orquestrador `scripts/lib/gates.mjs` (wrapper `scripts/gates.sh`): roda tudo, imprime `DETALHES` e, no fim, a lista `ID arquivo`.
- Exemplos de violação das regras próprias em `harness/violacoes/` e `harness/aplicar-violacao.sh`.

**Armadilha encontrada (incidente)**: a primeira versão da configuração do dependency-cruiser tinha `exclude: { path: node_modules }`. Isso removia do grafo os próprios alvos das regras que apontam para pacotes npm. Resultado: **G6 (`import type ... from 'express'`), G7 (`openai`) e G13 (`@prisma/client`) passavam em silêncio**, sem nenhum aviso. Só apareceu porque comparei a saída com o que eu sabia que existia no código (`attachment-service.ts` importa `express`). Corrigido (só `doNotFollow`). Guarda: o kit de gates (H14) planta cada violação e acusa regra "NÃO BARRADA".

**Primeira saída dos gates no código legado**: 62 violações em 10 regras (G1 e G3 limpos; G11 limpo).

| Regra | Linhas |
|---|---|
| G2 | 16 arquivos (33 `any`, 2 variáveis/parâmetros sem uso) |
| G4 | 5 rotas |
| G5 | 6 arquivos na API + 3 no front |
| G6 | 4 (serviços e seus testes) |
| G7 | 1 |
| G8 | 2 |
| G9 | 2 (ciclo `ticket-service` ↔ `notification-service`) |
| G10 | 16 (`lodash`, `axios`, `legacy-sla.ts`, exports mortos...) |
| G12 | 6 |
| G13 | 1 (o worker) |

Tempo da bateria completa: ~29 s no Windows (tipos 11 s, lint 5 s, arquitetura 3 s, testes 4 s, knip 6 s).

**Observação**: `axios` está declarado no front mas nunca é usado (o front usa `fetch`). A G10 pede remover dependência sem uso; remover só do `package.json` e do lockfile não muda comportamento.

**Commit**: `H01-H04: gates e regras próprias`
