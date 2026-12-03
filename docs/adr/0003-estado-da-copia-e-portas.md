# ADR-0003: Estado da cópia em `.balcao/` e portas dinâmicas

- Status: Aceita
- Data: 2026-12-03

## Contexto
Cada cópia precisa de: porta da API, do front e do banco; pasta de anexos; PIDs da API, do worker e do front; logs. A subida precisa ser repetível sem derrubar (idempotente) e a derrubada precisa saber *exatamente* o que a subida iniciou.

## Problema
Sem estado persistido, `down` teria de adivinhar processos por porta ou por nome, e poderia matar processo de outra cópia ou de outro sistema (o `CLAUDE.md` antigo mandava `kill -9` no que estivesse na porta). Sem escolha dinâmica de porta, a 2ª cópia não sobe.

## Opções
### A. Portas fixas por cópia (ex.: calculadas por hash do caminho) e sem arquivo de estado
- Prós: simples; previsível.
- Contras: hash pode colidir; porta calculada pode estar ocupada por outro sistema; `down` ainda não sabe os PIDs.

### B. Portas livres escolhidas na hora + arquivo de estado em `.balcao/` (ignorado pelo Git)
- Prós: sempre acha porta livre; estado explícito (portas, PIDs, caminhos) permite `down` preciso; re-subida reaproveita as mesmas portas quando possível, então o link do front não muda entre subidas.
- Contras: janela de corrida se duas subidas iniciarem no mesmo milissegundo; arquivo de estado pode ficar defasado se a máquina reiniciar (tratado: PID morto = ignorado).

### C. Registro global (`~/.balcao/registry.json`) com todas as cópias
- Prós: evita corrida entre cópias; permite listar tudo.
- Contras: estado fora da cópia, que sobrevive ao clone apagado e vira lixo; mais código para pouco ganho.

## Decisão
**Opção B.** Estado em `.balcao/` na raiz da cópia:
```
.balcao/
  estado.json    portas, id da cópia, nome do projeto Compose, banco, pasta de anexos, PIDs
  anexos/        pasta de anexos desta cópia (absoluta)
  logs/          api.log, worker.log, web.log
```
- **Id da cópia**: `<nome-da-pasta>-<hash curto do caminho absoluto>` (só `[a-z0-9-]`). Estável e distinto entre cópias.
- **Portas**: começam nos padrões antigos (API 4000, front 5173, banco 5432) e sobem até achar uma livre; a porta 3000 é pulada (é de outro sistema da empresa, segundo o `CLAUDE.md` antigo); portas já registradas no `estado.json` têm preferência.
- **Re-subida**: `up` primeiro encerra o que o `estado.json` diz que a cópia iniciou, depois reaproveita as portas.

## Consequências
- `down` só toca em PIDs e no projeto Compose registrados: não afeta outra cópia.
- `.balcao/` entra no `.gitignore` (e o kit de gates exige `git status` limpo).
- Corrida de portas entre duas subidas simultâneas: aceita, porque cada subida confere a porta imediatamente antes de usá-la e falha com mensagem clara; uma segunda tentativa resolve.
