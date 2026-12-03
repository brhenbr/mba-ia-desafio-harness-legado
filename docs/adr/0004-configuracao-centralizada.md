# ADR-0004: Configuração só em `config/`, injetada por construtor

- Status: Aceita
- Data: 2026-12-03

## Contexto
Hoje `process.env` é lido em seis arquivos da API (`main.ts`, `middlewares/auth.ts`, `routes/tickets.ts`, `ai-client.ts`, `triage-worker.ts`, `attachment-service.ts`) e `import.meta.env` em três lugares do front. Cada leitura tem o seu próprio valor padrão (`'dev-secret'`, `4000`, `/tmp/balcao/uploads`, `localhost:4000`). A G5 exige: `process.env` só em `api/src/config/`; `import.meta.env` só em `web/src/config/`.

## Problema
Além de a G5 exigir, a configuração espalhada é o que impede o isolamento por cópia: para mudar porta, banco, pasta de anexos ou origem do CORS é preciso achar cada leitura. E um serviço que lê `process.env` no topo do módulo não é testável sem mexer no ambiente.

## Opções
### A. Um módulo `config/env.ts` que valida tudo com zod e é importado de onde precisar
- Prós: simples; um lugar só.
- Contras: serviços e rotas passam a importar a configuração global, então os testes unitários dependem de variáveis de ambiente (hoje `DATABASE_URL` é obrigatória e derrubaria testes de serviço).

### B. `config/env.ts` valida e exporta um objeto tipado; a **composição** (`container`, `main`, `worker`) lê a configuração e **injeta valores** nos serviços por construtor
- Prós: serviços e rotas continuam puros e testáveis sem ambiente; o ponto de leitura é único e pequeno; combina com o composition root (ADR-0005).
- Contras: construtores ganham parâmetros; é preciso passar a configuração até onde ela é usada.

### C. Injeção de dependência por contêiner (tsyringe, awilix)
- Prós: padronizado.
- Contras: biblioteca nova (CLAUDE.md antigo pede para perguntar antes), desproporcional ao tamanho do projeto.

## Decisão
**Opção B.** O `config/env.ts` passa a ser a única fonte; os valores padrões vivem ali (inclusive `JWT_SECRET=dev-secret`, `AI_MODE=fake`, `PORT=4000`, `TRIAGE_INTERVAL_MS=2000`), de modo que **sem nenhuma variável o comportamento é o de hoje**. O arquivo carrega `.env` se existir (`process.loadEnvFile`) para quem roda `npm run dev` à mão. `DATABASE_URL` continua obrigatória. No front, `web/src/config/index.ts` expõe `API_URL`.

## Consequências
- O isolamento por cópia vira só "passar variáveis de ambiente diferentes" (ADR-0003).
- Os scripts do `package.json` deixam de usar `--env-file=.env` (que falhava se o arquivo não existisse).
- A regra G5 (ESLint) e a G12 de endereços fixos (ADR-0012) têm `config/` como única exceção, que é exatamente "a que define a própria regra".
