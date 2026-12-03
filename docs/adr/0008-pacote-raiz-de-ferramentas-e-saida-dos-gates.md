# ADR-0008: Ferramentas num pacote raiz e formato único de saída dos gates

- Status: Aceita
- Data: 2026-12-03

## Contexto
ESLint, typescript-eslint, dependency-cruiser e knip precisam estar instalados em algum lugar. `api/` e `web/` têm cada um o seu `package.json` e o seu `package-lock.json`. O enunciado exige um comando único, sem parar na primeira falha, com **uma linha por violação**: `ID arquivo` (e o nome da dependência na G10).

## Problema
Duplicar as ferramentas em `api/` e `web/` dobra instalação e configuração, e mistura dependência de verificação com dependência de execução (e o knip, ao rodar em `api/`, olharia as próprias ferramentas como "sem uso"). Cada ferramenta tem um formato de saída próprio; sem uma camada única, o agente teria de ler cinco formatos.

## Opções
### A. Ferramentas em `devDependencies` de `api/` e de `web/`
- Prós: sem pacote novo.
- Contras: duplicação; dois lockfiles com as mesmas ferramentas; o ESLint teria duas configurações.

### B. `package.json` na raiz só com ferramentas (não é workspace)
- Prós: uma instalação, uma configuração de ESLint e de dependency-cruiser para os dois pacotes; `api/` e `web/` e os lockfiles deles não mudam; `npm ci` na raiz respeita o lockfile.
- Contras: mais um `npm ci` na subida; knip precisa ser apontado para cada pacote.

### C. npm workspaces
- Prós: um único `node_modules`.
- Contras: reescreve os lockfiles de `api/` e `web/` e muda a resolução; arrisca o `npm ci` do avaliador e a caixa-preta; invasivo.

## Decisão
**Opção B.** Raiz com `package.json` + `package-lock.json` (ESLint, typescript-eslint, dependency-cruiser, knip). O orquestrador `scripts/lib/gates.mjs` roda cada ferramenta, **captura a saída**, converte para o formato único e imprime, no final:

```
GATES: 4 regra(s) com violação
G2 api/src/http/errors.ts
G4 api/src/http/routes/stats.ts
G10 api/package.json lodash
```

Todas as verificações rodam sempre; o código de saída é ≠ 0 se houver qualquer violação. Se uma ferramenta falhar sem produzir saída reconhecível (crash), o orquestrador registra `GX <ferramenta> falhou` e sai ≠ 0: nunca "passa em silêncio".

## Consequências
- O agente lê uma lista só, ordenada por regra, e corrige.
- Para o hook, o orquestrador aceita `--rapido` (tipos, lint e arquitetura, sem testes e sem knip) e `--regra G4` para rodar só uma regra.
- Adicionar uma regra é: mapear o ID no orquestrador e documentar a motivação.
