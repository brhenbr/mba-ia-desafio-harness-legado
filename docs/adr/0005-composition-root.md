# ADR-0005: Composition root fora de `http/`

- Status: Aceita
- Data: 2026-12-03

## Contexto
As rotas de `http/routes/` fazem `new TicketService(ticketRepository, replyRepository)` e importam `repositories/*` (e até `prisma` direto, em `health.ts` e `stats.ts`). Cada arquivo de rota monta o seu próprio grafo de objetos. A G4 proíbe `http/` de importar `@prisma/client` e qualquer módulo de `repositories/`.

## Problema
Alguém precisa conhecer as implementações concretas (repositório Prisma) para ligar tudo. Se não for `http/`, tem que ser outra camada. Além disso, `TicketService` é instanciado em dois arquivos de rota, e o worker monta o seu próprio `PrismaClient`.

## Opções
### A. Rotas recebem os serviços prontos; um módulo `container.ts` na raiz de `src/` monta repositórios, serviços e integrações; `main.ts` chama `createApp(deps)`
- Prós: `http/` só conhece `services/` e `domain/`; dá para testar rotas com serviços falsos; o worker reutiliza o mesmo container; uma instância de cada serviço.
- Contras: `createApp` e cada `routes/*` viram fábricas (funções que recebem dependências).

### B. Manter `new` dentro das rotas e mover só os repositórios para trás de "fábricas" em `services/`
- Prós: diff menor.
- Contras: `services/` passaria a conhecer implementações concretas de `repositories/`; só empurra o problema; a G4 passaria, mas o espírito (rota não conhece persistência) ficaria pela metade.

### C. Mover tudo para uma pasta `application/`
- Prós: nome expressivo.
- Contras: as pastas fixas do enunciado não podem ser renomeadas, e criar uma camada nova duplicaria `services/`.

## Decisão
**Opção A.** Arquivo `api/src/container.ts` (composition root da API) com `createContainer(config)` que devolve os serviços; `http/app.ts` exporta `createApp(deps)`; cada arquivo de `http/routes/` exporta uma função `xRoutes(service...)`. `main.ts` e `jobs/triage-worker.ts` são os dois pontos de entrada e os únicos que lêem a configuração (ADR-0004) e chamam o container.

## Consequências
- Regra de dependência, de fora para dentro: `main`/`worker` → `container` → `http` · `services` · `repositories` · `integrations` → `domain`. `http/` e `services/` nunca apontam para `repositories/` (G4) nem um para o outro no sentido proibido (G6).
- Testes de serviço continuam sem banco; testes de rota (se um dia houver) injetam serviços falsos.
- `container.ts` é um arquivo novo fora das pastas fixas (permitido pelo enunciado: "você pode criar outras pastas e arquivos").
