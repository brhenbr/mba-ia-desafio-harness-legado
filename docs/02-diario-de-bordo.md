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
