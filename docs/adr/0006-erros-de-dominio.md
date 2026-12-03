# ADR-0006: Erros de domínio sem status HTTP

- Status: Aceita
- Data: 2026-12-03

## Contexto
`HttpError(status, code, message)` vive em `http/errors.ts` e é lançado por `ticket-service` e `attachment-service`. A G6 proíbe `services/` de importar qualquer módulo de `http/`. O contrato HTTP (status e código de erro) não pode mudar.

## Problema
Os serviços precisam sinalizar falhas de regra de negócio sem importar `http/`. Ao mesmo tempo, a resposta HTTP precisa continuar exatamente a mesma (`{"error": "<code>", "message": "..."}` com o mesmo status).

## Opções
### A. Mover `HttpError` para `domain/` sem mudar nada
- Prós: menor diff; passa na G6.
- Contras: o domínio passa a carregar um conceito de transporte (status HTTP); atende a letra da regra e não o espírito.

### B. Erro de domínio com `code` semântico (`AppError(code, message)`); a camada HTTP traduz `code` para status por uma tabela
- Prós: o domínio descreve *o que* aconteceu (`not_found`, `forbidden`...), não *como* responder; já existe um `code` estável por tipo de falha, então a tabela é curta e explícita; ao trocar o transporte (fila, CLI) o domínio não muda.
- Contras: a tabela `code → status` precisa ser mantida em sincronia (um `code` novo sem status cai em 500).

### C. Hierarquia de classes (`NotFoundError`, `ForbiddenError`...)
- Prós: tipagem forte, `instanceof`.
- Contras: mais código e mais arquivos; os testes existentes comparam `code`.

## Decisão
**Opção B.** `domain/errors.ts` exporta `AppError` (com `code`). `http/errors.ts` mantém `errorHandler` e a tabela:

| code | status |
|---|---|
| `bad_request` | 400 |
| `unauthorized`, `invalid_credentials` | 401 |
| `forbidden` | 403 |
| `not_found` | 404 |
| `email_taken`, `invalid_transition` | 409 |
| `file_too_large` | 413 |
| `unsupported_type` | 415 |
| `validation_error` | 422 |

Um `code` fora da tabela é erro de programação e responde 500 `internal_error` (como um erro inesperado hoje). Os formatos `{"error", "message"}` de `notFoundHandler`, `MulterError` (422) e JSON inválido (400) ficam como estão.

## Consequências
- Mensagens e códigos não mudam, então a caixa-preta é o árbitro.
- Os testes unitários que comparavam `err.status` passam a comparar `err.code`.
- `EmailTakenError` e `InvalidCredentialsError` agora são subclasses de `AppError` (com `code` `email_taken` e `invalid_credentials` e a mesma mensagem de antes), então a rota de autenticação deixou de traduzir erros: o `errorHandler` faz tudo.
