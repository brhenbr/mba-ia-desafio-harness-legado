# ADR-0002: Um Postgres por cópia (projeto do Compose), em vez de um banco compartilhado

- Status: Aceita
- Data: 2026-12-03

## Contexto
O `docker-compose.yml` fixa `5432:5432` e um volume `pgdata`. Duas worktrees brigam pela porta e pelo volume. O enunciado aceita "outra base no mesmo Postgres ou outro Postgres, como preferir". Critério de aceite: *derrubar uma cópia encerra tudo que a subida dela iniciou e não afeta a outra*.

## Problema
Alguém tem de ser o dono do Postgres. Se um Postgres é compartilhado entre cópias, a cópia que o iniciou não pode simplesmente derrubá-lo ao sair, e as outras não podem depender de uma cópia que pode ser derrubada.

## Opções
### A. Um Postgres compartilhado, uma base por cópia (`balcao_<id>`)
- Prós: um contêiner só, menos memória e menos portas; criar base é barato.
- Contras: dono do contêiner é ambíguo (quem derruba?); derrubar a cópia que o criou afeta as demais, o que viola o critério; precisa de contagem de referências ou de "nunca derrubar"; um `docker compose down -v` apaga a base de todas.

### B. Um Postgres por cópia, como projeto do Compose com nome derivado do caminho da cópia (`balcao-<id>`)
- Prós: ciclo de vida igual ao da cópia (sobe e derruba junto); volume próprio por projeto; porta dinâmica; nada compartilhado, então nada a coordenar; o critério de aceite é satisfeito por construção.
- Contras: um contêiner a mais por cópia (dezenas de MB de RAM); porta extra para alocar.

### C. SQLite ou Postgres embutido em processo
- Prós: sem Docker.
- Contras: trocar banco está fora de escopo (e muda comportamento); descartada.

## Decisão
**Opção B.** O custo (um contêiner extra) é pequeno perto da simplicidade e da garantia de isolamento total. O `docker-compose.yml` ganha `DB_PORT` parametrizável (padrão 5432, para o uso manual continuar igual) e um `healthcheck`. A subida chama `docker compose -p balcao-<id> up -d --wait`.

## Consequências
- Derrubar = `docker compose -p balcao-<id> down`. O volume é mantido por padrão (dados sobrevivem), e `down.sh --limpar` apaga também o volume.
- O nome do projeto vem do caminho absoluto da cópia (ver ADR-0003): é estável entre subidas e diferente entre cópias.
- Quem tem Postgres local ocupando a 5432 deixa de ser problema: a porta é escolhida livre.
