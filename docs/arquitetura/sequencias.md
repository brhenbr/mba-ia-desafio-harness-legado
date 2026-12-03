# Diagramas de sequência

## 1. Login

```mermaid
sequenceDiagram
    actor U as Usuário
    participant W as Front
    participant R as http/routes/auth
    participant S as AuthService
    participant D as UserRepository
    U->>W: e-mail e senha
    W->>R: POST /api/auth/login
    R->>R: valida corpo (zod)
    R->>S: login(email, senha)
    S->>D: findByEmail
    D-->>S: usuário (com hash)
    S->>S: bcrypt.compare
    alt credenciais ok
        S-->>R: usuário sem o hash
        R-->>W: 200 { token (JWT, 8 h), user }
        W->>W: guarda token e usuário no localStorage
    else e-mail ou senha errados
        S-->>R: InvalidCredentialsError (AppError)
        R-->>W: 401 { error: invalid_credentials }
    end
```

## 2. Abrir chamado e triagem pela IA

O worker não é chamado pela API: o banco é o canal (estado `pending`).

```mermaid
sequenceDiagram
    actor C as Cliente
    participant W as Front
    participant A as API (tickets)
    participant TS as TicketService
    participant DB as Postgres
    participant K as Worker (TriageService)
    participant IA as AiClient (fake ou OpenAI)

    C->>W: título e descrição
    W->>A: POST /api/tickets (JWT)
    A->>TS: create(user, corpo)
    TS->>TS: só cliente; valida tamanhos
    TS->>DB: INSERT ticket (triageStatus = pending)
    A-->>W: 201 chamado (categoria e prioridade nulas)
    W-->>C: tela do chamado: "Em triagem"

    loop a cada TRIAGE_INTERVAL_MS (2 s)
        K->>DB: SELECT pending ORDER BY createdAt LIMIT 10
        DB-->>K: chamados pendentes
        K->>IA: classify(título, descrição)
        alt classificou
            IA-->>K: categoria e prioridade
            K->>DB: UPDATE category, priority, triageStatus = done
        else falhou ("[falha-ia]" no título ou erro da IA)
            IA--xK: erro
            K->>DB: UPDATE triageStatus = failed
        end
    end

    W->>A: GET /api/tickets/:id (a tela consulta de novo)
    A-->>W: "Financeiro / prioridade Urgente"
```

## 3. Atendimento: assumir, responder e resolver

```mermaid
sequenceDiagram
    actor T as Atendente
    participant A as API
    participant TS as TicketService
    participant N as notification-service
    participant DB as Postgres

    T->>A: POST /api/tickets/:id/assign
    A->>TS: assign(user, id)
    TS->>TS: cliente não pode; resolvido não pode
    TS->>DB: UPDATE status = in_progress, assignee = atendente
    TS->>N: notifyAssignee (log)
    A-->>T: 200 chamado

    T->>A: POST /api/tickets/:id/suggest-reply
    A->>A: SuggestionService (só atendente ou admin)
    A-->>T: 200 { suggestion }

    T->>A: POST /api/tickets/:id/replies { body }
    TS->>DB: INSERT reply
    A-->>T: 201 resposta

    T->>A: POST /api/tickets/:id/resolve
    A->>TS: resolve(user, id)
    TS->>TS: só quem assumiu (ou admin); só em andamento
    TS->>DB: UPDATE status = resolved
    A-->>T: 200 chamado

    Note over TS,DB: se o cliente responder depois, addReply reabre o chamado (status = open) mantendo o responsável
```

## 4. Anexo: enviar e baixar

```mermaid
sequenceDiagram
    actor U as Usuário
    participant R as http/routes/tickets (multer)
    participant S as AttachmentService
    participant FS as Pasta de anexos da cópia
    participant DB as Postgres

    U->>R: POST /api/tickets/:id/attachments (multipart, campo "file")
    R->>R: multer guarda o arquivo em memória
    R->>S: upload(user, id, UploadedFile)
    S->>S: o usuário enxerga o chamado? (404 se não)
    S->>S: obrigatório, no máximo 5 MB, png, jpeg, pdf ou txt
    S->>FS: grava uuid + extensão
    S->>DB: INSERT attachment
    R-->>U: 201 anexo

    U->>R: GET /api/attachments/:id/download
    R->>S: getForDownload(user, id)
    S->>DB: busca o anexo e confere o acesso ao chamado
    S-->>R: arquivo e caminho
    R-->>U: 200 + Content-Disposition (res.sendFile)
```

## 5. Subida do ambiente (`bash scripts/up.sh`)

```mermaid
sequenceDiagram
    actor Dev as Dev ou agente
    participant UP as scripts/lib/up.mjs
    participant ST as .balcao/estado.json
    participant NPM as npm
    participant DK as Docker Compose
    participant PR as Prisma
    participant P as Processos (API, worker, front)
    participant G as Git

    Dev->>UP: bash scripts/up.sh
    UP->>ST: lê o estado da subida anterior
    opt já havia processos desta cópia
        UP->>P: encerra só os PIDs registrados
    end
    UP->>NPM: npm ci (raiz, api, web) se faltar ou o lock mudou
    UP->>PR: prisma generate (o npm 11 não roda scripts de instalação)
    UP->>UP: escolhe portas livres (reaproveita as anteriores)
    UP->>DK: up -d --wait (projeto balcao-id, DB_PORT)
    DK-->>UP: Postgres saudável
    UP->>PR: migrate deploy
    UP->>PR: seed (upsert, idempotente)
    UP->>P: inicia a API (PORT, DATABASE_URL, WEB_ORIGIN, UPLOAD_DIR)
    UP->>P: espera /api/health
    UP->>P: inicia o worker e o front (VITE_API_URL)
    UP->>G: git config core.hooksPath .githooks
    UP->>ST: grava portas e PIDs
    UP-->>Dev: endereços, banco, anexos e logs
```

## 6. Derrubada (`bash scripts/down.sh`)

```mermaid
sequenceDiagram
    actor Dev
    participant DN as scripts/lib/down.mjs
    participant ST as .balcao/estado.json
    participant P as Processos desta cópia
    participant DK as Docker Compose (projeto desta cópia)

    Dev->>DN: bash scripts/down.sh [--limpar]
    DN->>ST: lê os PIDs
    DN->>P: encerra front, worker e API (árvore de processos)
    DN->>DK: down (com --limpar: --volumes)
    DN->>ST: apaga o estado
    DN-->>Dev: pronto (outras cópias não são tocadas)
```

## 7. Commit com o hook e os gates

```mermaid
sequenceDiagram
    actor Dev as Dev ou agente
    participant GIT as git commit
    participant H as .githooks/pre-commit
    participant G as scripts/lib/gates.mjs
    participant F as Ferramentas

    Dev->>GIT: git commit
    GIT->>H: executa o hook
    H->>G: gates.sh --rapido
    par tipos
        G->>F: tsc (api e web)  → G1
    and lint
        G->>F: ESLint → G2, G5, G12
    and arquitetura
        G->>F: dependency-cruiser → G4, G6, G7, G8, G9, G13
    and supressões
        G->>G: busca textual → G11
    end
    F-->>G: resultados
    alt nenhuma violação
        G-->>H: GATES OK (código 0)
        H-->>GIT: segue
        GIT-->>Dev: commit criado
    else há violação
        G-->>H: lista "ID arquivo" (código 1)
        H-->>GIT: bloqueia
        GIT-->>Dev: commit recusado, com a lista
    end
    Note over G,F: bash scripts/gates.sh (completo) soma G3 (Vitest) e G10 (knip)
```
