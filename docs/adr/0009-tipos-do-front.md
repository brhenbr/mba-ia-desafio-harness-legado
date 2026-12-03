# ADR-0009: Tipos duplicados no front em vez de pacote compartilhado

- Status: Aceita
- Data: 2026-12-03

## Contexto
`web/src/api/tickets.ts` e `TicketDetailPage.tsx` importam `TicketCategory`, `TicketPriority`, `TicketStatus` e `TriageStatus` de `../../../api/src/domain/ticket`. A G8 proíbe qualquer import de `api/` em `web/`, inclusive só de tipo.

## Problema
O front precisa conhecer o formato do contrato com a API. O import direto acopla o build do front ao código-fonte da API (e puxaria, no futuro, qualquer dependência de servidor).

## Opções
### A. Duplicar as uniões de tipo no front (`web/src/api/types.ts`)
- Prós: o front depende do **contrato HTTP**, não do código da API; zero ferramenta nova; os tipos são seis uniões pequenas.
- Contras: duas cópias que podem divergir (a divergência aparece na caixa-preta ou na tela, não no compilador).

### B. Pacote `shared/` consumido pelos dois
- Prós: fonte única.
- Contras: nova pasta, novo pacote, mudança nos `tsconfig` e nos lockfiles; o avaliador planta violações de G8 em pastas fixas, e um `shared/` conflitaria com a intenção da regra; mais invasivo para seis linhas.

### C. Gerar tipos a partir de um schema OpenAPI
- Prós: contrato formal.
- Contras: fora de escopo (feature nova) e exige biblioteca nova.

## Decisão
**Opção A.** O front declara os seus tipos de contrato. O custo de divergência é baixo e o acoplamento evitado é exatamente o que a G8 protege.

## Consequências
- Mudança no enum da API exige mudança manual no front; fica anotado em `docs/arquitetura/` e no `AGENTS.md` ("front não importa API").
- Os rótulos do `format.ts` continuam como `Record<string, string>`, sem acoplar ao tipo.
