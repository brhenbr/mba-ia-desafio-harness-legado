# ADR-0017: Fim de linha LF garantido por `.gitattributes`

- Status: Aceita
- Data: 2026-12-03

## Contexto
O desenvolvimento acontece no Windows com `core.autocrlf=true`, e os scripts rodam em Linux e macOS. Um `.sh` com CRLF falha no Linux (`bash\r: No such file or directory`). Além disso, o checkout deixou os arquivos antigos em CRLF no disco, o que fez uma edição em lote falhar em silêncio (incidente 5 em [`incidentes.md`](../incidentes.md)).

## Problema
Garantir LF nos arquivos do repositório, em qualquer sistema, sem depender da configuração de cada máquina.

## Opções
### A. Confiar no `core.autocrlf` de cada pessoa
- Contras: é exatamente o que falha; configuração local não viaja com o clone.

### B. `.gitattributes` com `* text=auto eol=lf` (e `*.sh`, `.githooks/*` explícitos)
- Prós: versionado; vale para o clone, a worktree e o WSL; o Git normaliza na entrada e na saída.
- Contras: arquivos que já estavam no disco continuam CRLF até serem reescritos (resolvido uma vez com `sed`; `git ls-files --eol` mostra o que falta).

### C. Um gate que reprova CRLF
- Prós: mecânico.
- Contras: com B o clone já vem em LF; o gate seria ruído para o avaliador e custo para manter. Fica como regra no `AGENTS.md`.

## Decisão
**Opção B.** `.gitattributes` na raiz. O `AGENTS.md` pede LF e mostra como conferir (`git ls-files --eol`).

## Consequências
- Clones novos já nascem em LF; scripts `.sh` funcionam em Linux e macOS.
- Se aparecer `w/crlf` num clone antigo: converter uma vez e seguir.
