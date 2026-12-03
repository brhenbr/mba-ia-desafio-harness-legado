# Manual do usuário: Balcão

O Balcão é a central de chamados da empresa. Este manual tem duas partes: **usar o sistema** (para quem abre e atende chamados) e **operar o ambiente** (para quem sobe o Balcão numa máquina, como pessoa ou como agente de código).

## Parte 1: usar o Balcão

### Conceitos

| Termo | Significado |
|---|---|
| Chamado | Um pedido de ajuda aberto por um cliente, com título e descrição |
| Status | **Aberto** (ninguém assumiu) → **Em andamento** (um atendente assumiu) → **Resolvido** |
| Triagem | A IA lê o chamado em segundo plano e define a **categoria** (Financeiro, Técnico, Conta ou Outros) e a **prioridade** (Baixa, Média, Alta ou Urgente). Enquanto isso, o chamado mostra **Em triagem** |
| Papéis | **Cliente** abre e acompanha os seus chamados; **atendente** assume, responde e resolve; **admin** faz tudo que o atendente faz e vê as estatísticas |

### Entrar

1. Abra o endereço do front informado pela subida (por exemplo `http://localhost:5173`). Use exatamente o endereço com `localhost` que o `up.sh` imprimiu: abrir por `127.0.0.1` causa erro de CORS.
2. Em **Entrar no Balcão**, informe e-mail e senha e clique em **Entrar**.
3. Contas de demonstração:

| Papel | E-mail | Senha |
|---|---|---|
| Admin | `admin@balcao.dev` | `Admin@123` |
| Atendente | `agente@balcao.dev` | `Agente@123` |
| Cliente | `cliente@balcao.dev` | `Cliente@123` |

A sessão dura 8 horas. Depois disso, entre de novo. Se a tela ficar em branco, saia (botão **Sair**, no canto superior direito), limpe os dados do site no navegador e entre de novo.

**Criar conta nova**: na tela de entrada, clique em **Cadastre-se**, informe nome, e-mail e senha (mínimo de 8 caracteres) e clique em **Cadastrar**. Contas novas são sempre de **cliente**. Um e-mail já cadastrado é recusado.

### Como cliente

**Abrir um chamado**
1. No menu, clique em **Novo chamado**.
2. Preencha o **Título** (de 3 a 120 caracteres) e a **Descrição** (de 10 a 5000 caracteres).
3. Clique em **Abrir chamado**. Você vai para a tela do chamado, que mostra **Em triagem**.
4. Em poucos segundos a tela se atualiza sozinha para algo como **Financeiro / prioridade Urgente**. Se a IA não conseguir classificar, aparece **Triagem falhou**.

**Acompanhar**: em **Chamados** ("Meus chamados") estão só os seus, do mais novo para o mais antigo, 20 por página (use **Anterior** e **Próxima**). Clique no título para abrir.

**Conversar**: na tela do chamado, escreva em **Responder** e clique em **Enviar resposta**. Se o chamado já estava **Resolvido**, a sua resposta o **reabre** (volta para Aberto, mantendo o atendente responsável).

**Anexar um arquivo**: em **Anexos**, escolha o arquivo e clique em **Enviar anexo**. Aceita **PNG, JPEG, PDF e TXT**, de até **5 MB**. Para baixar, clique em **Baixar** ao lado do anexo.

### Como atendente

1. **Chamados** lista todos os chamados. Use o filtro **Status** (Todos, Aberto, Em andamento, Resolvido).
2. Abra um chamado e clique em **Assumir**: o status vira **Em andamento** e o chamado passa a ser seu. Não é possível assumir um chamado **Resolvido**.
3. Responda em **Responder**. O botão **Sugerir resposta** preenche o texto com uma sugestão da IA (você pode editar antes de enviar).
4. Quando terminar, clique em **Resolver**. Só quem assumiu o chamado (ou o admin) pode resolver, e só um chamado **Em andamento**.

### Como admin

Tudo o que o atendente faz, mais o menu **Estatísticas**: três tabelas com a contagem de chamados **por status**, **por categoria** e **por prioridade**. Chamados que ainda não passaram pela triagem entram em **untriaged** (sem triagem).

### Mensagens comuns

| Mensagem | O que significa |
|---|---|
| E-mail ou senha inválidos | Credenciais erradas |
| Título deve ter entre 3 e 120 caracteres / Descrição deve ter entre 10 e 5000 caracteres | Campo fora do tamanho permitido |
| Só clientes podem abrir chamados | Atendentes e admins não abrem chamados |
| Chamado não encontrado | O chamado não existe, ou é de outro cliente |
| Chamado resolvido não pode ser assumido | Reabra (pelo cliente) antes de assumir |
| Só quem assumiu o chamado pode resolver | Outro atendente tentou resolver |
| O arquivo pode ter no máximo 5 MB / Tipo de arquivo não suportado | Anexo fora das regras |
| Token inválido / Token ausente | A sessão expirou: entre de novo |

---

## Parte 2: operar o ambiente

Para quem sobe o Balcão (pessoa ou agente de código). Pré-requisitos: **Node.js 22+**, **Docker** e **Git**, em Linux, macOS ou WSL.

### Subir

```bash
bash scripts/up.sh
```

Sem nenhum outro passo, o comando instala as dependências, sobe o banco desta cópia, migra, carrega a seed, inicia API, worker e front e imprime os endereços, o banco e a pasta de anexos. Pode ser repetido a qualquer momento. A primeira subida demora mais (instalação das dependências e imagem do Postgres).

### Derrubar

```bash
bash scripts/down.sh            # encerra os processos e o Postgres desta cópia, mantendo os dados
bash scripts/down.sh --limpar   # apaga também o banco e os anexos desta cópia
```

### Várias cópias ao mesmo tempo

```bash
git worktree add ../copia-b
cd ../copia-b && bash scripts/up.sh
```

A cópia nova recebe as suas próprias portas (por exemplo API 4001, front 5174 e banco 5433), o seu Postgres, a sua pasta de anexos e o seu worker. Um chamado criado numa cópia não aparece na outra. Derrubar uma não afeta a outra.

### Conferir se está tudo no ar

| O quê | Como |
|---|---|
| API | `curl <URL da API>/api/health` deve responder `{"status":"ok","db":"ok"}` |
| Front | abrir a URL do front |
| Worker | criar um chamado e ver a triagem sair de **Em triagem**; ou ler `.balcao/logs/worker.log` |
| Processos e portas desta cópia | `.balcao/estado.json` |

### Quando algo dá errado

| Sintoma | O que fazer |
|---|---|
| "o Docker não está respondendo" | Inicie o Docker Desktop (ou o serviço do Docker) e rode `up.sh` de novo |
| Porta ocupada | Nada a fazer: o `up.sh` escolhe a próxima porta livre sozinho |
| A API ou o front não sobem | Leia `.balcao/logs/api.log` e `.balcao/logs/web.log` |
| Chamado fica em **Em triagem** para sempre | O worker caiu: rode `up.sh` de novo (ele reinicia todos os processos desta cópia) |
| Erro de CORS no navegador | Abra o front pelo endereço `localhost` que o `up.sh` imprimiu |
| Quer recomeçar do zero | `bash scripts/down.sh --limpar` e depois `bash scripts/up.sh` |
| Os anexos sumiram | Ficam em `.balcao/anexos` da cópia; `down.sh --limpar` apaga |

### Testar o triador com falha

No modo fake, um chamado com `[falha-ia]` no título faz a triagem falhar (a tela mostra **Triagem falhou**).

### IA real

Por padrão a IA é fake (palavras-chave, sem chave). Para usar a OpenAI: `export AI_MODE=openai OPENAI_API_KEY=...` e rode `bash scripts/up.sh`.

### Para quem desenvolve

- `bash scripts/gates.sh` roda as verificações (tipos, lint, arquitetura, testes e código morto). O hook de commit roda a parte rápida.
- Detalhes de arquitetura em [`arquitetura/`](arquitetura/README.md) e decisões em [`adr/`](adr/README.md).
