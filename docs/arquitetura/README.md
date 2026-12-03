# Arquitetura do Balcão

Os diagramas usam [Mermaid](https://mermaid.js.org/) (o GitHub e o VS Code renderizam). Seguem o modelo C4: cada nível dá zoom no anterior.

| Documento | Conteúdo |
|---|---|
| [`c4.md`](c4.md) | Nível 1 (contexto), nível 2 (contêineres), nível 3 (componentes da API), implantação de duas cópias e regras de dependência |
| [`sequencias.md`](sequencias.md) | Login, abrir chamado e triagem, atendimento, anexos, subida e derrubada do ambiente, commit com hook |

Para o **porquê** das decisões, veja [`../adr/`](../adr/README.md).
