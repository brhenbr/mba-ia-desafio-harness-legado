# ADR-0001: Scripts de subida, derrubada e gates em Node, com wrappers Bash

- Status: Aceita
- Data: 2026-12-03

## Contexto
O enunciado pede "um comando" para subir, um para derrubar e um para os gates. A máquina do avaliador é Linux ou macOS com Docker, Git e Node LTS. O desenvolvimento acontece no Windows (Git Bash e PowerShell). Os scripts precisam: achar portas livres, guardar estado por cópia (PIDs, portas), matar árvores de processos, ler JSON das ferramentas de gate e montar uma lista final.

## Problema
Bash puro resolve bem "encadear comandos", mas é frágil para portas livres, JSON, árvore de processos e tem comportamentos diferentes entre GNU/BSD (`sed`, `lsof`, `ss`) e no Git Bash do Windows. Um script que só roda no Linux não pode ser testado durante o desenvolvimento aqui.

## Opções
### A. Bash puro
- Prós: é o idioma "natural" de script de ambiente; zero dependência.
- Contras: porta livre e parse de JSON dependem de `lsof`/`ss`/`jq` (nem sempre instalados); diferenças BSD/GNU; difícil testar no Windows; matar grupo de processos é diferente no Git Bash.

### B. Node (`.mjs`, sem dependências) com wrappers Bash de uma linha
- Prós: Node já é pré-requisito do projeto (>= 22); `net`, `child_process`, `fs` e `JSON` resolvem porta, processos e parse sem ferramenta externa; roda igual em Linux, macOS e Windows; dá para testar aqui; os wrappers `scripts/*.sh` mantêm o comando "de shell" que o enunciado espera.
- Contras: dois arquivos por comando (wrapper + implementação); quem espera Bash puro precisa ler JavaScript.

### C. Makefile / Taskfile / just
- Prós: interface padronizada.
- Contras: ferramenta extra que o avaliador pode não ter; Make no Windows é problema; a lógica complexa continuaria em shell.

## Decisão
**Opção B.** O que importa é ser reprodutível numa máquina limpa só com Node, Git e Docker, e testável aqui. Os wrappers (`scripts/up.sh`, `down.sh`, `gates.sh`) são `exec node scripts/lib/<nome>.mjs "$@"`. A implementação fica em `scripts/lib/`.

## Consequências
- O único requisito novo da máquina é o que o projeto já exige (Node >= 22).
- Toda lógica de ambiente é código de verdade, com tratamento de erro e mensagens úteis.
- O hook de Git e a documentação chamam os wrappers `.sh`; se um dia trocar de Node para outra coisa, só muda a implementação.
