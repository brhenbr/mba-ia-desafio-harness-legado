# Escopo e estratégia

> Documento de planejamento do desafio "Balcão: domando um legado para agentes".
> Fonte da verdade dos requisitos: [`ENUNCIADO.md`](../ENUNCIADO.md). Este documento diz **o que** vamos entregar e **como** vamos chegar lá. As decisões individuais estão em [`adr/`](adr/), o plano de execução em [`01-backlog.md`](01-backlog.md) e o relato do que aconteceu em [`02-diario-de-bordo.md`](02-diario-de-bordo.md).

## 1. Contexto

O Balcão é uma central de chamados (API Express + Prisma, worker de triagem, front React). Funciona, mas foi escrito "às pressas, por várias mãos e vários agentes". O time quer trabalhar nele com **vários agentes em paralelo, cada um na sua worktree**. Isso falha hoje por quatro motivos, que são as travas propositais do desafio:

| Trava | Sintoma | Causa no código |
|---|---|---|
| O Balcão acha que é a única cópia | A 2ª worktree não sobe | Porta 5432 no `docker-compose.yml`, 4000 e 5173 fixas, CORS fixo em `localhost:5173`, front com fallback `localhost:4000` em 3 lugares, anexos em `/tmp/balcao/uploads` |
| A documentação mente | Agente executa comando que não existe | `CLAUDE.md` cita `npm run migrate`, `controllers/`, `app.ts`, `api/tests/` (nada disso existe) e manda usar `any` e `kill -9` |
| A seed não aguenta 2ª subida | `Unique constraint failed` | `seed.ts` só faz `create` |
| O código ensina o desvio | Cada agente copia o que vê | Rota fala com o Prisma, serviço importa Express, `process.env` espalhado, front importa tipos da API |

## 2. Objetivo

Instalar o **harness** do Balcão: qualquer agente consegue **subir o ambiente, mexer no código e provar que não quebrou nada, sem ninguém do lado**. Não é reescrever o sistema nem criar feature.

### Entregas (resumo do enunciado)

1. **Ambiente**: um comando sobe tudo (API, worker, front, banco migrado, seed), um comando derruba; idempotente; duas cópias em paralelo sem conflito de porta, banco, anexos ou worker.
2. **Gates**: um comando roda G1–G10 + regras próprias, sem parar na primeira falha, imprime `ID arquivo` por violação e sai ≠ 0 se algo falhar. O código **passa** em todos (corrigido, não escondido).
3. **Hook de pre-commit** que roda tipos e lint e fica ativo após a subida.
4. **Documentação**: `AGENTS.md` (≤ 60 linhas, índice), `CLAUDE.md` apontando para ele, README para humanos.
5. **Registro de incidentes** (≥ 3 erros reais de agente, cada um com o hash do commit que corrigiu o harness).
6. **API idêntica**: rotas, corpos, status e códigos de erro não mudam.

### Entregas adicionais (pedido do autor, fora dos critérios)

Documentação de estudo: ADRs de todas as decisões, diário de bordo, diagramas C4, diagramas de sequência e manual do usuário. Só entram se não colidirem com os critérios de aceite (por exemplo, o `AGENTS.md` continua com ≤ 60 linhas e só aponta para esses documentos).

## 3. Escopo

### Dentro
- Scripts de subida/derrubada, isolamento por cópia, seed idempotente.
- Ferramentas e orquestrador de gates, hook, regras próprias com exemplos de violação.
- Refatoração **necessária** para o código respeitar as invariantes (G4 e G6 mexem em boa parte da API).
- Documentação (obrigatória e adicional).

### Fora (herdado do enunciado)
- Features novas ou mudança de comportamento, **mesmo que algo pareça bug**.
- CI, deploy, ambientes além do local.
- Trocar framework, ORM ou banco.
- Concorrência entre dois workers no mesmo banco.
- Testes de integração (continuam existindo, nenhum critério os cobra).
- IA real (o modo `openai` precisa continuar compilando).
- Qualidade visual do front.

### Restrições invioláveis
- **A API HTTP** é o contrato; a suíte `blackbox/` é o cinto de segurança.
- Contas da seed; IA em modo `fake` por padrão; worker como processo separado.
- Pastas e entradas fixas (`api/src/main.ts`, `config/`, `domain/`, `http/`, `services/`, `repositories/`, `integrations/`, `jobs/triage-worker.ts`, `web/src/`, `web/src/main.tsx`, padrão `api/src/**/*.test.ts`).
- Os scripts rodam em **Linux/macOS com Node LTS, Git e Docker** (a máquina do avaliador). O desenvolvimento aqui acontece no Windows, então tudo precisa ser validado também em Linux (WSL).

## 4. Linha de base (medida antes de mexer em qualquer coisa)

| Verificação | Resultado |
|---|---|
| `npm ci` em `api/`, `web/`, `blackbox/` | ok. **Mas o npm 11 não executa scripts de instalação**: o Prisma Client não é gerado sozinho (ver [ADR-0013](adr/0013-npm-ci-e-prisma-generate-explicito.md)) |
| `docker compose up -d`, `prisma migrate deploy`, `npm run seed` | ok na primeira vez; a seed falha na segunda |
| `tsc --noEmit` em `api/` | sem erros |
| Caixa-preta (`blackbox/`) contra a API subida do jeito antigo | **49 de 51 passam**. As 2 falhas são de anexos e acontecem só no Windows: `/tmp/balcao/uploads` não é caminho absoluto aqui e o `res.sendFile` do Express recusa. Uma pasta de anexos absoluta por cópia elimina o problema |

Violações das invariantes que já se enxergam lendo o código (a lista completa vem da saída dos gates):

| Regra | Onde |
|---|---|
| G4 | 5 arquivos de `http/routes/` importam repositórios, `prisma` ou `@prisma/client` |
| G5 | `process.env` em 6 arquivos de `api/src` fora de `config/`; `import.meta.env` em 3 lugares do front |
| G6 | `attachment-service.ts` importa `express` e `http/errors`; `ticket-service.ts` importa `http/errors` |
| G7 | `routes/tickets.ts` importa `openai` |
| G8 | 2 arquivos do front importam tipos de `api/src/domain/ticket` |
| G2 | dezenas de `any` explícito |
| G9 | ciclo `ticket-service` ↔ `notification-service` |
| G10 | `lodash` não usado, `utils/legacy-sla.ts` e outros exports mortos (a confirmar com a ferramenta) |

## 5. Estratégia

### 5.1 Princípios

1. **Regras primeiro, correção depois.** Escrever os gates, vê-los acender o código inteiro e corrigir guiado pela saída deles (é a dica do enunciado e o ciclo do harness engineering).
2. **Comportamento congelado.** A suíte caixa-preta roda depois de cada bloco de refatoração. Se mudar o resultado, a refatoração está errada, não o teste.
3. **Mecânico acima de documental.** Toda regra importante vira gate; documento só aponta. Documento que descreve comando precisa ser verificado por execução.
4. **Cada erro do agente vira mudança no harness**, registrada em `docs/incidentes.md` com o hash do commit.
5. **Um commit por história**, mensagem curta, para o histórico servir de material de estudo e de prova dos incidentes.
6. **Decisão que não é óbvia vira ADR** (contexto, problema, até 3 opções com prós e contras, decisão, consequências).

### 5.2 Ordem de execução

```
A. Planejamento ........ escopo, backlog, ADRs                       (este documento)
B. Gates (vermelhos) ... ferramentas + orquestrador; ver tudo acender
C. Refatoração ......... config → camadas → front → any/ciclos/código morto, até ficar verde
D. Ambiente ............ seed idempotente, compose, up/down, isolamento por cópia
E. Hook e kit .......... pre-commit; kit-gates; regras próprias com exemplos
F. Documentação ........ AGENTS.md, CLAUDE.md, README, incidentes
G. Verificação ......... fluxo do avaliador em clone limpo, em Linux (WSL), com 2 cópias
H. Material de estudo .. C4, sequências, manual do usuário, revisão dos ADRs
```

Por que gates antes do ambiente: a configuração centralizada (G5) é pré-requisito do isolamento por cópia (o ambiente injeta porta, banco e pasta de anexos via variáveis lidas só em `config/`). Fazer B e C antes de D evita refatorar duas vezes.

### 5.3 Como provar que nada quebrou

| Prova | Quando |
|---|---|
| `scripts/gates.sh` verde | fim de cada história de refatoração |
| Caixa-preta do repositório base contra a cópia subida | fim de cada bloco da etapa C e na etapa G |
| `kit-gates/verificar.sh` | etapa E (e a cada mudança de configuração de ferramenta) |
| Fluxo do avaliador (11 passos do enunciado) em clone limpo | etapa G |
| `git grep` de supressões; `wc -l AGENTS.md`; `ls -d` das pastas fixas | etapa G |

### 5.4 Riscos

| Risco | Mitigação |
|---|---|
| Ferramenta de gate ignora import só de tipo (G6, G8) | dependency-cruiser com `tsPreCompilationDeps: true`; coberto pelo kit ([ADR-0007](adr/0007-ferramentas-de-gate.md)) |
| Gate "passa" porque a configuração desligou a regra | rodar o kit e criar violações próprias em formas diferentes das do kit (o avaliador usa outras) |
| Refatoração muda comportamento sutil (ordem de erro, mensagem, status) | caixa-preta + testes unitários migrados; nenhuma mensagem de erro é reescrita |
| Scripts funcionam no Windows e quebram no Linux | validação final em WSL com clone novo |
| Corrida de portas entre duas subidas simultâneas | janela mínima aceita e documentada; re-sorteio na próxima subida |
| Dois `up` seguidos duplicam processos | `up` encerra primeiro o que a própria cópia iniciou (pidfile) |

## 6. Mapa de documentos

| Documento | Para quê |
|---|---|
| [`00-escopo-e-estrategia.md`](00-escopo-e-estrategia.md) | este documento |
| [`01-backlog.md`](01-backlog.md) | histórias, critérios de aceite, ordem e status |
| [`02-diario-de-bordo.md`](02-diario-de-bordo.md) | o que foi feito, na ordem, com os comandos e as saídas relevantes |
| [`adr/`](adr/) | decisões arquiteturais |
| [`incidentes.md`](incidentes.md) | erros de agente e a mudança de harness que os impede |
| `arquitetura/` | diagramas C4 e de sequência (etapa H) |
| `manual-do-usuario.md` | uso do Balcão por cliente, atendente e admin (etapa H) |

## 7. Resultado

Entregue em 2026-12-03, na branch `main` do fork. Evidências critério a critério em [`03-checklist-de-aceite.md`](03-checklist-de-aceite.md); o caminho percorrido, no [diário de bordo](02-diario-de-bordo.md).

| Meta | Resultado |
|---|---|
| Subir tudo com um comando, repetível | `bash scripts/up.sh`: ~55 s num clone novo, ~12 s na re-subida |
| Duas cópias sem conflito | portas, Postgres, anexos e worker próprios; derrubar uma não afeta a outra |
| Gates | 13 regras (G1 a G10 + G11 a G13), ~26 s; kit `19/19` em Windows e em Linux |
| Comportamento da API | caixa-preta do repositório base `51/51` nas duas cópias (linha de base: 49/51) |
| Hook | bloqueia erro de tipo e variável sem uso |
| Documentação | `AGENTS.md` com 48 linhas, README, 6 incidentes, 17 ADRs, C4 e sequências, manual do usuário |
| Maior surpresa | o `ps` do Linux chama o Node de `MainThread`: o script que passava no Windows duplicava processos no Linux (incidente 6) |
