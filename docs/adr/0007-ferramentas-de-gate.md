# ADR-0007: Ferramentas de gate: tsc, ESLint, dependency-cruiser, knip, Vitest

- Status: Aceita
- Data: 2026-12-03

## Contexto
O enunciado fixa dez invariantes e deixa a ferramenta a critério. Há armadilhas declaradas: G6 e G8 contam import **só de tipo**; G9 vale também para ciclos só de tipo; G10 inclui export de tipo sem uso e dependência declarada sem uso; o avaliador planta violações escritas de outras formas que as do kit.

## Problema
Escolher ferramentas que (1) enxerguem import só de tipo, (2) cubram várias formas de escrever o mesmo erro e (3) sejam rápidas o bastante para rodar em hook.

## Opções (por grupo de regras)

### G4, G6, G7, G8, G9 (regras de dependência e ciclos)
- **A. dependency-cruiser** com `tsPreCompilationDeps: true`. Prós: regras declarativas por caminho e por pacote npm; vê import só de tipo quando a opção está ligada; detecta ciclos; resolve imports relativos que atravessam pastas (G8). Contras: mais uma configuração; é preciso ligar a opção, senão ignora type-only silenciosamente.
- **B. ESLint `no-restricted-imports` / `import/no-cycle`**. Prós: uma ferramenta só. Contras: ciclo e resolução de caminho entre pacotes são fracos; `import type` exige configuração por regra; `import/no-cycle` é lento.
- **C. madge** para ciclos. Prós: simples. Contras: ignora type-only por padrão; não cobre as demais regras.

### G5 (`process.env`, `import.meta.env`)
- **A. ESLint com seletores AST** (`no-restricted-syntax`). Prós: cobre `process.env.X`, `const {X} = process.env`, `process['env']`, `import.meta.env`; ignora comentário e string. Contras: seletor exige cuidado.
- **B. grep/regex.** Prós: trivial. Contras: falso positivo em comentário e texto; formas exóticas escapam.

### G1, G2, G3, G10
- G1 `tsc --noEmit` por pacote; G2 ESLint (`@typescript-eslint/no-unused-vars`, `no-explicit-any`) com `--max-warnings 0`; G3 Vitest com reporter JSON; G10 **knip** (arquivo, export, tipo e dependência sem uso). Alternativas (ts-prune, depcheck, unimported) cobrem pedaços; o knip cobre os três de uma vez, entende Vitest e Vite, e trata os arquivos de teste como entrada.

## Decisão
- **G1** tsc · **G2, G5** ESLint (typescript-eslint) · **G3** Vitest · **G4, G6, G7, G8, G9** dependency-cruiser com `tsPreCompilationDeps: true` · **G10** knip.
- Nenhuma configuração exclui arquivo de `api/src` ou `web/src`, e nenhuma usa comentário de supressão. As exceções são as que definem a regra (`config/` na G5).

## Consequências
- Cinco ferramentas, mas só duas configurações grandes (ESLint e dependency-cruiser).
- A "armadilha" do tipo-only fica coberta por uma única opção; se alguém a desligar, o kit de gates (`G06-a`, `G08`) passa a falhar.
- Toda mudança de configuração de ferramenta exige rodar o kit (uma opção errada desliga a regra sem aviso).
