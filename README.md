# Balcão

Central de chamados. Clientes abrem chamados, uma IA faz a triagem (categoria e prioridade) em segundo plano, atendentes assumem, respondem e resolvem, e o admin acompanha as estatísticas.

Este repositório é o Balcão com o **harness** instalado: um comando sobe o ambiente inteiro, um comando de gates barra o desvio de arquitetura, um hook de Git roda os gates no commit e a documentação para agentes diz só o que é verdade. Funciona com várias cópias do repositório (worktrees) ao mesmo tempo.

```
api/          API (Express + Prisma + Postgres) e worker de triagem
web/          front (React + Vite)
blackbox/     testes caixa-preta da API (o contrato HTTP)
scripts/      subida, derrubada e gates
harness/      regras próprias dos gates e exemplos de violação
kit-gates/    kit que testa os gates (planta violações e confere)
docs/         escopo, backlog, ADRs, incidentes, arquitetura (C4), manual do usuário
```

## Como rodar

**Pré-requisitos**: Node.js 22 ou superior, Docker (com `docker compose`) e Git. Linux, macOS ou WSL.

```bash
bash scripts/up.sh      # sobe tudo
bash scripts/down.sh    # derruba tudo desta cópia
bash scripts/gates.sh   # roda os gates
```

**`up.sh`** faz, sem nenhum outro passo: instala as dependências (`npm ci`, sem mexer nos lockfiles), gera o Prisma Client, sobe um Postgres próprio desta cópia, aplica as migrations, carrega a seed, inicia a API, o worker de triagem e o front, e ativa o hook de pré-commit. Ao terminar informa:

```
Balcão no ar.
  Front    http://localhost:5173
  API      http://localhost:4000   (saúde: http://localhost:4000/api/health)
  Banco    postgresql://balcao:balcao@127.0.0.1:5432/balcao   (Postgres do projeto Compose balcao-<id>)
  Anexos   <cópia>/.balcao/anexos
  Logs     <cópia>/.balcao/logs
```

- Pode rodar de novo sem derrubar: ele encerra o que a própria cópia iniciou e sobe de novo (a seed é idempotente).
- **`down.sh`** encerra os processos e o Postgres que **aquela cópia** iniciou; não afeta outras cópias. Os dados ficam. `down.sh --limpar` apaga também o banco e os anexos.
- A IA roda em modo **fake** (palavras-chave, sem chave nenhuma). Para usar a OpenAI, exporte `AI_MODE=openai` e `OPENAI_API_KEY` antes do `up.sh`.
- Para usar duas cópias: `git worktree add ../copia-b && cd ../copia-b && bash scripts/up.sh`. Cada uma recebe as suas portas (a partir de 4000, 5173 e 5432, pulando as ocupadas), o seu banco, a sua pasta de anexos e o seu worker; o front de cada cópia conversa com a API da própria cópia.
- Se algo não subir, olhe `.balcao/logs/` (`api.log`, `worker.log`, `web.log`).

### Testes

```bash
cd api && npm test                                              # unitários (sem banco)
cd blackbox && npm ci && API_URL=<URL da API> npm test         # caixa-preta, contra uma cópia no ar
```

A URL da API é a que o `up.sh` imprimiu. Os testes de integração (`cd api && npm run test:integration`) usam um banco `balcao_test` criado à mão; nenhum gate depende deles.

## Contas da seed

| Papel | E-mail | Senha |
|---|---|---|
| admin | `admin@balcao.dev` | `Admin@123` |
| atendente | `agente@balcao.dev` | `Agente@123` |
| cliente | `cliente@balcao.dev` | `Cliente@123` |

## Gates

`bash scripts/gates.sh` roda **todas** as verificações (nunca para na primeira falha) e termina com uma linha por violação, `ID arquivo` (e o nome da dependência na G10). Sai com código diferente de zero se qualquer regra falhar. Opções: `--rapido` (sem testes e sem código morto; é o que o hook roda) e `--regra G4` (só uma regra).

| ID | Regra | Ferramenta |
|---|---|---|
| G1 | Zero erro de tipo em `api/` e `web/` | `tsc --noEmit` |
| G2 | Lint sem erro e sem warning; sem `any` explícito, variável ou import sem uso | ESLint + typescript-eslint |
| G3 | Testes unitários da API passam | Vitest |
| G4 | `api/src/http/` não importa `@prisma/client` nem `repositories/` | dependency-cruiser |
| G5 | `process.env` só em `api/src/config/`; `import.meta.env` só em `web/src/config/` | ESLint (regra própria, AST) |
| G6 | `api/src/services/` não importa `express`, `multer` nem `http/` (nem só de tipo) | dependency-cruiser (`tsPreCompilationDeps`) |
| G7 | O pacote `openai` só em `api/src/integrations/` | dependency-cruiser |
| G8 | `web/` não importa arquivos de `api/` (nem só de tipo) | dependency-cruiser (`tsPreCompilationDeps`) |
| G9 | Sem import circular em `api/src` e `web/src` (inclusive só de tipo) | dependency-cruiser |
| G10 | Sem arquivo, export, tipo exportado ou dependência sem uso | knip |
| **G11** | Sem `eslint-disable`, `@ts-ignore`, `@ts-expect-error`, `@ts-nocheck` em `api/src` e `web/src` | busca textual no orquestrador |
| **G12** | Sem `localhost`, `127.0.0.1`, `0.0.0.0` ou `/tmp/` em literais fora de `config/` | ESLint (regra própria, AST) |
| **G13** | `@prisma/client` só em `api/src/repositories/` | dependency-cruiser |

Nenhum arquivo de `api/src` ou `web/src` está fora das verificações. A única exceção é a que define a regra: `config/` nas regras G5 e G12.

### Regras próprias (G11, G12, G13)

Nascem de coisas descobertas no Balcão; a motivação completa está no [ADR-0012](docs/adr/0012-regras-proprias.md).

| Regra | Por que existe | Exemplo de violação (versionado em `harness/violacoes/`) |
|---|---|---|
| G11 sem supressão | O `CLAUDE.md` antigo mandava usar `any` "para não travar a entrega". Esconder o erro é o mesmo atalho. | `G11-supressao` |
| G12 sem endereço fixo | `localhost:4000`, `localhost:5173` e `/tmp/balcao/uploads` espalhados impediam duas cópias de coexistirem. A G5 pega `process.env`, não o literal. | `G12-endereco-fixo` |
| G13 Prisma só em repositório | O worker criava o próprio `PrismaClient` com `process.env.DATABASE_URL`. A G4 só olhava `http/`. | `G13-prisma-fora-de-repositorio` |

Para ver uma regra própria barrar, aplique o exemplo, rode os gates e desfaça:

```bash
bash harness/aplicar-violacao.sh G12             # cria os arquivos de exemplo
bash scripts/gates.sh --regra G12                # falha e lista G12 <arquivo>
bash harness/aplicar-violacao.sh G12 --desfazer  # remove os arquivos
bash harness/verificar-regras-proprias.sh        # faz isso para as três regras de uma vez
```

O `kit-gates/` testa as dez invariantes: `bash kit-gates/verificar.sh . "bash scripts/gates.sh"` (precisa do `git status` limpo).

### Hook de Git

`up.sh` define `git config core.hooksPath .githooks`. O `.githooks/pre-commit` roda `bash scripts/gates.sh --rapido` (tipos, lint, supressões e arquitetura) e bloqueia o commit se algo falhar. Funciona também nas worktrees.

## Decisões

Cada decisão tem um ADR (contexto, opções com prós e contras, escolha e consequências) em [`docs/adr/`](docs/adr/README.md).

**Como as cópias foram isoladas** (ADR-0002, ADR-0003): cada cópia tem um **projeto próprio do Docker Compose** (`balcao-<nome-da-pasta>-<hash do caminho>`), com o seu Postgres, o seu volume e uma porta livre; a pasta de anexos é `.balcao/anexos` da própria cópia; API, worker e front recebem por variável de ambiente a porta, o banco, os anexos e a origem do CORS (a API da cópia libera só o front da cópia, e o front aponta para a API da cópia). O estado (portas e PIDs) fica em `.balcao/estado.json`, e é isso que o `down.sh` usa para encerrar exatamente o que a subida iniciou.

**Como as violações que já existiam foram corrigidas** (ADR-0004 a 0009): primeiro foram escritos os gates e a saída deles (62 violações) virou o roteiro da refatoração, sem esconder nada:
- *Configuração* (G5, G12): `config/env.ts` é o único leitor do ambiente e traz os padrões; os valores são injetados nos serviços por construtor.
- *Camadas* (G4, G6, G7, G13): rotas viraram fábricas que recebem serviços prontos; um `container.ts` (composition root) liga repositórios, IA e serviços; a lógica que estava nas rotas e no worker virou serviço (`StatsService`, `SuggestionService`, `TriageService`); os serviços lançam `AppError` com um código e a camada HTTP traduz em status.
- *Front* (G8): tipos do contrato duplicados no front, em vez de importar da API.
- *Qualidade* (G1, G2, G9, G10): `any` virou tipo, o ciclo `ticket-service` ↔ `notification-service` foi desfeito, e saíram o código morto (`legacy-sla.ts`, exports sem uso) e as dependências `lodash` e `axios`.
- O comportamento não mudou: a caixa-preta do repositório base passa 51/51 em duas cópias ao mesmo tempo.

**O que mudou na documentação para agentes** (ADR-0014): o `CLAUDE.md` antigo citava comandos e pastas que não existiam (`npm run migrate`, `controllers/`, `api/tests/`) e mandava usar `any`, `kill -9` e `console.log`. Foi substituído por um `AGENTS.md` de menos de 60 linhas que é só índice (subir, derrubar, gates, contas, camadas e onde está o detalhe); o `CLAUDE.md` apenas aponta para ele. Regra importante virou gate, não texto.

## Mais documentação

- [Escopo e estratégia](docs/00-escopo-e-estrategia.md) · [Backlog](docs/01-backlog.md) · [Diário de bordo](docs/02-diario-de-bordo.md)
- [Registro de incidentes](docs/incidentes.md): erros de agente e a mudança no harness que impede a repetição
- [Arquitetura (C4) e diagramas de sequência](docs/arquitetura/README.md) · [Manual do usuário](docs/manual-do-usuario.md)
