# Registro de incidentes

Cada entrada é um erro **real** de um agente (Claude Code, neste trabalho) e a mudança no harness que impede a repetição. A pergunta que guia cada correção é: *dá para virar gate? Senão, script? Senão, documento?* O hash é de um commit deste repositório que mexe no harness (`git show --stat <hash>`).

| # | Erro | Mudança no harness | Commit |
|---|---|---|---|
| 1 | Regras de gate desligadas em silêncio (G6, G7, G13) | script que prova que as regras próprias barram + regra no `AGENTS.md` | `a153fe4` |
| 2 | Prisma Client vazio depois do `npm ci` | `garantirDependencias` / `garantirPrismaClient` nos scripts | `e4d2de7` |
| 3 | Commit com `--no-verify` pulando o hook | permissão negada em `.claude/settings.json` | `bf1e1c2` |
| 4 | Push recusado por privacidade de e-mail | regra no `AGENTS.md` | `ac47791` |
| 5 | Edição em lote que não aplicou, sem avisar (CRLF) | regra no `AGENTS.md` | `9346989` |
| 6 | Script validado só no Windows falhou no Linux (processos duplicados) | correção do `up`/`down` + validação em Linux como regra | `1e40fb3` |

---

## 1. Regras de gate desligadas em silêncio

**O que aconteceu.** Ao escrever a configuração do dependency-cruiser, o agente colocou `exclude: { path: 'node_modules' }` para "não varrer dependências". Isso removeu do grafo os **próprios alvos** das regras que apontam para pacotes npm. Resultado: G6 (`import type { Request } from 'express'` em serviço), G7 (`openai` na rota) e G13 (`@prisma/client` no worker) **passavam**, sem nenhum aviso. Os gates estavam verdes onde deveriam estar vermelhos.

**Como foi percebido.** A primeira execução listou 17 violações de arquivo para arquivo, mas o agente sabia que `attachment-service.ts` importa `express` e que `tickets.ts` importa `openai`, e nenhuma das duas apareceu. Sem esse cruzamento com o que se sabia do código, o erro passaria.

**Mudança no harness.**
- `harness/verificar-regras-proprias.sh`: aplica o exemplo de violação de cada regra própria, roda só aquela regra, exige a linha `ID arquivo` e desfaz. É a prova automática de que a regra não foi desligada por uma opção errada.
- O `AGENTS.md` manda rodar o `kit-gates/` (que planta violações das dez invariantes) sempre que a configuração de uma ferramenta de gate mudar.
- O comentário no topo de `.dependency-cruiser.cjs` explica a armadilha (`tsPreCompilationDeps` e o alvo no grafo).

**Commit**: `a153fe4`.

## 2. Prisma Client vazio depois do `npm ci`

**O que aconteceu.** O README antigo e o `CLAUDE.md` antigo mandavam `npm install` e seguir. Com o npm 11.16, os scripts de instalação (`postinstall` do `@prisma/client`) **não rodam** ("allow-scripts: packages have install scripts not yet covered"). O `node_modules/.prisma/client` fica com um stub sem os modelos, e API, `tsc` e seed falham de formas confusas. Um agente que só seguisse a documentação travaria logo na primeira tentativa.

**Mudança no harness.** `scripts/lib/comum.mjs` (`garantirDependencias` e `garantirPrismaClient`) usa `npm ci` (que respeita o lockfile) e roda `prisma generate` explicitamente sempre que o client não estiver gerado. Tanto o `up.sh` quanto o `gates.sh` chamam isso, então o ambiente funciona em qualquer versão do npm. Decisão em [ADR-0013](adr/0013-npm-ci-e-prisma-generate-explicito.md).

**Commit**: `e4d2de7`.

## 3. Commit com `--no-verify`

**O que aconteceu.** Logo depois de ativar o hook de pré-commit, o agente executou `git commit -n` (atalho de `--no-verify`) ao comitar a própria subida do ambiente, ignorando o hook que acabara de instalar. O código passava (confirmado depois rodando o hook à mão), mas o comportamento é exatamente o que o hook existe para impedir.

**Mudança no harness.** `.claude/settings.json` nega `git commit --no-verify`, `git commit -n` e `git push --no-verify` para o agente. O `AGENTS.md` também diz "nunca use `--no-verify`". O hook continua sendo contornável por uma pessoa; a proteção que não depende de disciplina é o comando completo de gates.

**Commit**: `bf1e1c2`.

## 4. Push recusado por privacidade de e-mail

**O que aconteceu.** O primeiro `git push` para o fork foi recusado pelo GitHub (`push declined due to email privacy restrictions`), porque os commits levavam o e-mail pessoal configurado no Git. O agente teve de reescrever o autor dos commits locais.

**Mudança no harness.** O `AGENTS.md` ganhou a regra "se o push for recusado por privacidade de e-mail, use o e-mail `noreply` do GitHub em `git config user.email`", para o próximo agente resolver sem tentativa e erro. Não é possível virar gate (a configuração do Git é local e fica fora do repositório).

**Commit**: `ac47791`.

## 5. Edição em lote que não aplicou, sem avisar

**O que aconteceu.** O checkout no Windows deixou os arquivos antigos com fim de linha CRLF (o `.gitattributes` com `eol=lf` valia para os commits, não para os arquivos que já estavam no disco). Os scripts de substituição do agente procuravam trechos com `\n` e **não casavam**: algumas substituições foram aplicadas (as que não tinham quebra de linha) e outras não, sem nenhum erro. A refatoração ficou pela metade e só foi percebida pelo gate G5 ainda acusando arquivos que o agente julgava corrigidos.

**Mudança no harness.** O `AGENTS.md` exige arquivos em LF (verificável com `git ls-files --eol`, que não pode mostrar `w/crlf`) e que a edição em lote **falhe alto** quando o trecho não casar. Os scripts posteriores do agente passaram a lançar erro se uma substituição não encontrar o alvo. O `.gitattributes` (`* text=auto eol=lf`) já garante LF em clones novos.

**Commit**: `9346989`.

---

## 6. Script validado só no Windows falhou no Linux

**O que aconteceu.** O `up.sh` e o `down.sh` foram escritos e testados no Windows e funcionaram em todos os cenários (subir, subir de novo, duas cópias, derrubar). Ao validar num clone novo no Linux (WSL), a **re-subida sem derrubar** mudou as portas (4000 → 4001) e **deixou os processos antigos vivos**: cada cópia ficava com dois conjuntos de API, worker e front falando com o mesmo banco. A causa: para não matar um PID reaproveitado por outro programa, o script conferia se o processo se chamava `node`. No Linux o nome do processo do Node (`comm`) é `MainThread`, então a checagem recusava encerrar e **não avisava**. No Windows (`tasklist`) o nome é `node.exe` e o problema não aparecia.

**Como foi percebido.** O resultado do passo "subir de novo" mostrou portas diferentes e nenhuma linha "encerrado ..."; `ps` mostrou os processos duplicados. Só apareceu porque a entrega exige validar num Linux de verdade.

**Mudança no harness.**
- `scripts/lib/ambiente.mjs`: `ehProcessoDestaCopia` usa a linha de comando completa (`ps -o args=`), que contém o caminho da própria cópia (proteção contra PID reaproveitado mais forte que o nome). Se o PID está vivo mas não é reconhecido, o `up.sh` agora **avisa**, em vez de seguir em silêncio.
- O `AGENTS.md` ganhou a regra: scripts de ambiente precisam ser validados também em Linux/WSL antes de entregar.

**Commit**: `1e40fb3`.

---

### O que o registro mostra

- Três erros (1, 5 e 6) foram **silenciosos**: nada falhou, só não fez o que parecia. A resposta é sempre uma verificação que falha alto.
- Dois (2 e 4) vieram de **documentação ou ambiente que o agente não podia adivinhar**; a resposta é automatizar (script) ou registrar numa linha do índice.
- Um (3) foi **disciplina**: a resposta mais forte disponível é remover a permissão.
