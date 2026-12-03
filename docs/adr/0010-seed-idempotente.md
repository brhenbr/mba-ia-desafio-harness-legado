# ADR-0010: Seed idempotente por `upsert` com IDs fixos

- Status: Aceita
- Data: 2026-12-03

## Contexto
`prisma/seed.ts` usa `create` para três usuários e três chamados. Na segunda execução falha com `Unique constraint failed` (e-mail único). O enunciado exige que a subida possa rodar de novo sem derrubar, sem quebrar nem duplicar, e que as contas continuem entrando. A suíte caixa-preta depende das três contas e usa os chamados da seed.

## Problema
Os chamados e respostas da seed não têm chave natural (o id é `uuid()` gerado). Sem identidade estável, não há como "criar se não existir" sem duplicar.

## Opções
### A. Verificar antes (`findFirst` por título e cliente) e criar se não achar
- Prós: sem mudar ids.
- Contras: título pode ser editado/duplicado por usuário e a verificação passa a depender de dado mutável; corrida em duas subidas simultâneas.

### B. `upsert` com **IDs fixos** (UUIDs constantes no código), `update: {}` para não sobrescrever o que o uso já mudou
- Prós: idempotente por construção; mesma identidade em todas as cópias; trivial de ler.
- Contras: ids constantes no código (aceitável: é dado de demonstração).

### C. Rodar a seed só se o banco estiver vazio (contar usuários)
- Prós: simples.
- Contras: banco "meio populado" (seed interrompida) nunca se completa; não é idempotente de verdade.

## Decisão
**Opção B.** Três usuários por `upsert` em `email` (já único); chamados e respostas por `upsert` em `id` constante com `update: {}`. A senha é regravada só na criação.

## Consequências
- Rodar a seed N vezes dá o mesmo estado; dados criados pelo uso permanecem.
- A seed é segura para a subida chamar **sempre** (sem lógica de "já rodou?").
- Se alguém mudar a senha de uma conta da seed, a seed não a restaura (por escolha: `update: {}`).
