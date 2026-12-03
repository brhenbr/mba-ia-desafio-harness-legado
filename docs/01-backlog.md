# Backlog

Histórias na ordem de execução. Cada história vira **um commit** (mensagem `HNN: resumo`). O status é atualizado ao concluir; a evidência fica no [diário de bordo](02-diario-de-bordo.md).

Legenda: ⬜ pendente · 🔄 em andamento · ✅ concluída

## Épico A: Planejamento

### H00: Escopo, estratégia, backlog e ADRs iniciais ✅
**Como** autor do desafio, **quero** o plano escrito antes de codar, **para** estudar as decisões depois.
- Aceite: `docs/00-escopo-e-estrategia.md`, este backlog e os ADRs planejados existem; remoto `origin` aponta para o fork.

## Épico B: Gates (as regras primeiro)

### H01: Pacote de ferramentas e orquestrador de gates ✅
**Como** agente, **quero** um único comando que rode todas as verificações sem parar na primeira falha, **para** saber o que corrigir.
- Aceite: `bash scripts/gates.sh` roda G1, G2, G3 e imprime uma linha `ID arquivo` por violação; sai ≠ 0 se houver alguma; todas as verificações rodam mesmo com falhas anteriores.
- Depende de: ADR-0007, ADR-0008.

### H02: Regras de arquitetura G4–G9 ✅
- Aceite: dependency-cruiser cobre G4, G6, G7, G8, G9 (inclusive import só de tipo); ESLint cobre G5 (`process.env`, `import.meta.env`, em todas as formas de escrita).

### H03: G10, código morto ✅
- Aceite: knip em `api/` e `web/` acusa arquivo sem uso, export sem uso (inclusive tipo) e dependência sem uso, com o nome da dependência na linha.

### H04: Regras próprias G11–G13 e exemplos de violação ✅
- Aceite: cada regra tem motivação documentada e exemplo versionado que, aplicado, faz os gates falharem; script para aplicar/desfazer o exemplo.
- Depende de: ADR-0012.

**Ao final do Épico B**: os gates acendem o código inteiro. Essa saída é o backlog técnico do Épico C.

## Épico C: Refatoração guiada pelos gates (comportamento congelado)

### H05: Configuração centralizada (G5 e fundação do isolamento) ⬜
- Aceite: `api/src/config/` é o único lugar com `process.env`; `web/src/config/` o único com `import.meta.env`; CORS, porta, segredo JWT, modo de IA, pasta de anexos e intervalo do worker vêm da configuração.
- Depende de: ADR-0004.

### H06: Camadas da API (G4, G6, G7) ⬜
- Aceite: `http/` não importa repositórios nem Prisma; `services/` não importa Express, Multer nem `http/`; `openai` só em `integrations/`; composition root fora de `http/`; erros de domínio sem status HTTP; a API responde igual (caixa-preta 51/51 contra cópia com anexos absolutos).
- Depende de: ADR-0005, ADR-0006.

### H07: Front sem acoplamento com a API (G8, G5 no front) ⬜
- Aceite: nenhum import de `api/` em `web/`; tipos de domínio locais ao front; endereço da API em um lugar só.
- Depende de: ADR-0009.

### H08: Tipos e lint limpos (G1, G2) ⬜
- Aceite: zero `any` explícito, zero variável/import sem uso, zero erro de tipo, sem warning.

### H09: Ciclos e código morto (G9, G10) ⬜
- Aceite: sem ciclo em `api/src` e `web/src`; sem arquivo, export ou dependência sem uso; **sem** supressão e **sem** exclusão de arquivos nas ferramentas.

**Ao final do Épico C**: `bash scripts/gates.sh` verde.

## Épico D: Ambiente que sobe sozinho

### H10: Seed idempotente ⬜
- Aceite: rodar a seed N vezes não falha nem duplica; as 3 contas continuam entrando.
- Depende de: ADR-0010.

### H11: Subida e derrubada com isolamento por cópia ⬜
- Aceite: `bash scripts/up.sh` num clone limpo deixa API, worker, front, banco migrado e seed no ar e informa endereços, banco e pasta de anexos; 2ª execução sem derrubar funciona; `bash scripts/down.sh` encerra só o que aquela cópia iniciou; IA continua `fake`.
- Depende de: ADR-0001, ADR-0002, ADR-0003, ADR-0013.

### H12: Duas cópias em paralelo ⬜
- Aceite: duas worktrees sobem juntas com portas, banco, anexos e worker diferentes; chamado de uma não aparece na outra; cada uma tria os seus; derrubar uma não afeta a outra; caixa-preta passa nas duas.

## Épico E: Barreira no commit e prova dos gates

### H13: Hook de pre-commit ⬜
- Aceite: ativo após `up.sh` em clone novo; bloqueia erro de tipo e variável sem uso; a configuração mostra que roda tipo e lint.
- Depende de: ADR-0011.

### H14: Kit de gates ⬜
- Aceite: `bash kit-gates/verificar.sh . "bash scripts/gates.sh"` sem nenhuma `NÃO BARRADA`, `sem o ID`, `sem o arquivo` ou `fora do formato`; mais violações próprias em formas diferentes das do kit.

## Épico F: Documentação obrigatória

### H15: `AGENTS.md` e `CLAUDE.md` ⬜
- Aceite: `AGENTS.md` ≤ 60 linhas com subir/derrubar/gates, contas, camadas e onde está o detalhe; todo comando e caminho citado existe; `CLAUDE.md` só aponta para ele.
- Depende de: ADR-0014.

### H16: README para humanos ⬜
- Aceite: seções Como rodar, Contas da seed, Gates (regras, ferramenta, exemplo de violação das regras próprias), Decisões, link do registro de incidentes.

### H17: Registro de incidentes ⬜
- Aceite: ≥ 3 entradas reais, cada uma com o que houve, a mudança de harness e o hash de um commit existente que mexe no harness.

## Épico G: Verificação fim a fim

### H18: Fluxo do avaliador em clone limpo (Linux) ⬜
- Aceite: os 11 passos do enunciado passam em clone novo no WSL, com duas cópias; supressões = 0; `wc -l AGENTS.md` ≤ 60; pastas fixas presentes.

## Épico H: Material de estudo (adicional)

### H19: Diagramas C4 e de sequência ⬜
- Aceite: C4 níveis 1 a 3 (contexto, contêineres, componentes) e sequências (login, abertura + triagem, anexo, subida do ambiente, gates/hook), em Mermaid.

### H20: Manual do usuário ⬜
- Aceite: passo a passo por papel (cliente, atendente, admin) e guia de operação do ambiente.

### H21: Revisão final dos ADRs e do diário ⬜
- Aceite: todos os ADRs refletem o que foi de fato implementado (status e consequências reais).

## Definição de pronto (vale para toda história)

- `bash scripts/gates.sh` verde (a partir de H01; antes disso, `tsc` e testes unitários).
- Caixa-preta sem regressão quando a história toca a API.
- Nenhum comentário de supressão, nenhum arquivo excluído de verificação.
- ADR escrito se houve decisão não óbvia; diário de bordo atualizado.
- Um commit, mensagem curta.
