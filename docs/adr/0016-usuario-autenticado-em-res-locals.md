# ADR-0016: Usuário autenticado em `res.locals`, não em `req.user` por `any`

- Status: Aceita
- Data: 2026-12-03

## Contexto
O código original fazia `(req as any).user = ...` no middleware e lia `req.user` nas rotas. Compilava só porque `asyncHandler` declarava `req: any`. O lint (G2) proíbe `any` explícito.

## Problema
Como tipar o usuário autenticado sem `any` e sem uma extensão global dos tipos do Express.

## Opções
### A. Estender `Express.Request` com `declare global { namespace Express { interface Request { user } } }`
- Prós: `req.user` tipado em todo lugar.
- Contras: `namespace` global é proibido pelas regras recomendadas do ESLint (`no-namespace`) e é um efeito colateral invisível; o arquivo de declaração vira "arquivo sem uso" para o knip.

### B. `res.locals.user` com um helper `currentUser(res)` que devolve `CurrentUser`
- Prós: `res.locals` é o lugar que o Express reserva para dados da requisição; sem extensão global; o helper é a única conversão de tipo, num lugar só.
- Contras: troca `req.user` por `currentUser(res)` em todas as rotas (mudança mecânica).

### C. Criar um tipo `AuthedRequest` e converter por `as` em cada rota
- Contras: espalha a conversão; fácil esquecer o `requireAuth`.

## Decisão
**Opção B.** `http/middlewares/auth.ts` exporta `currentUser(res)`; `requireAuth` preenche `res.locals.user`.

## Consequências
- Nenhum `any` no pipeline de autenticação; nenhuma extensão global.
- A rota que esquecer `requireAuth` recebe `undefined` do `res.locals` em tempo de execução (igual ao legado), não um erro de compilação.
