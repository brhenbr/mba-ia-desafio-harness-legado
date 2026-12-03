# ADR-0012: Regras próprias G11, G12 e G13

- Status: Aceita
- Data: 2026-12-03

## Contexto
O enunciado pede, além das dez invariantes, **pelo menos duas regras nossas**: algo descoberto no Balcão que vale proteger, com motivação documentada e exemplo de violação versionado que faz os gates falharem. Escolhemos o que o legado nos ensinou de verdade durante a análise.

## Problema
Quais descobertas merecem virar gate, e não só texto no `AGENTS.md`? O critério: já causou (ou causaria) incidente, é verificável por máquina e não tem falso positivo relevante.

## Opções (candidatas)
### A. Sem supressões (G11)
- Descoberta: o `CLAUDE.md` antigo manda "use `any` para não travar a entrega". É o mesmo atalho de `eslint-disable`/`@ts-ignore`: esconde a violação em vez de corrigir. O enunciado já proíbe, mas nada barra mecanicamente entre uma entrega e outra.
- Prós: barato (busca de texto); evita regressão silenciosa dos outros gates.
- Contras: nenhum relevante.

### B. Sem endereço fixo fora de `config/` (G12)
- Descoberta: a trava nº 1 do enunciado. `localhost:4000` em três lugares do front, `localhost:5173` no CORS, `/tmp/balcao/uploads` nos anexos. É o que impede duas cópias de coexistirem. A G5 pega `process.env` mas **não** pega o literal.
- Prós: protege o isolamento por cópia; fácil de detectar por AST (literais e templates).
- Contras: `config/` precisa ser a exceção (é a que define a regra).

### C. `@prisma/client` só em `repositories/` (G13)
- Descoberta: o worker original criava o seu próprio `PrismaClient` com `process.env.DATABASE_URL`, fora do repositório. A G4 só olha `http/`, então esse caminho continuaria aberto.
- Prós: fecha a persistência numa camada só (`jobs/`, `services/`, `integrations/`, `domain/` também).
- Contras: nenhum relevante; os tipos do Prisma que o serviço usa chegam pelas interfaces dos repositórios.

### Descartadas
- "Todo serviço tem teste ao lado": o enunciado planta arquivos novos em `services/` sem teste; a regra dispararia ruído em toda rodada do avaliador sem proteger nada novo.
- "Sem `console.log`": o worker e as notificações usam `console.log` como log de aplicação; proibir exigiria um logger (feature).

## Decisão
Adotar **as três** (A, B e C):

| ID | Regra | Ferramenta | Exemplo de violação (versionado) |
|---|---|---|---|
| G11 | Sem `eslint-disable`, `@ts-ignore`, `@ts-expect-error` nem `@ts-nocheck` em `api/src` e `web/src` | orquestrador (busca textual, igual ao `git grep` do enunciado) | `harness/violacoes/G11-supressao/` |
| G12 | Sem `localhost`, `127.0.0.1`, `0.0.0.0` nem `/tmp/` em literais de `api/src` e `web/src`, fora de `config/` | ESLint (seletor de literal) | `harness/violacoes/G12-endereco-fixo/` |
| G13 | `@prisma/client` só em `api/src/repositories/` | dependency-cruiser | `harness/violacoes/G13-prisma-fora-de-repositorio/` |

O formato dos exemplos é o do `kit-gates/` (`manifesto` + `arquivos/*.modelo`), aplicados por `bash harness/aplicar-violacao.sh <ID>` e desfeitos por `bash harness/aplicar-violacao.sh <ID> --desfazer`.

## Consequências
- G12 e G13 transformam as duas travas mais caras do legado (endereço fixo e persistência espalhada) em verificação automática.
- A exceção de `config/` na G12 é a mesma da G5: a configuração é o único lugar legítimo de valores padrão.
- Quem criar uma regra nova precisa do tripé: motivação aqui, exemplo versionado, linha no README.
