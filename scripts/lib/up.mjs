// Sobe o Balcão inteiro desta cópia: banco, migrations, seed, API, worker e front. Idempotente. (docs/adr/0001 a 0003)
import { mkdirSync } from 'node:fs'
import path from 'node:path'
import {
  PASTA_ANEXOS, PASTA_LOGS, PORTAS_PADRAO, bancoRodando, compose, dormir, encerrar, escolherPorta, esperarHttp, esperarPortaLivre,
  gravarEstado, idDaCopia, iniciar, lerEstado, projetoCompose, ultimasLinhas, vivo,
} from './ambiente.mjs'
import { RAIZ, executar, garantirDependencias, node } from './comum.mjs'

const log = (m) => console.log(m)
const falhar = (m) => {
  console.error(`\nERRO: ${m}`)
  process.exit(1)
}

async function pararAnterior(estado) {
  if (!estado?.pids) return
  for (const [nome, pid] of Object.entries(estado.pids)) {
    if (await encerrar(pid)) log(`  encerrado ${nome} da subida anterior (pid ${pid})`)
    else if (vivo(pid)) log(`  AVISO: ${nome} (pid ${pid}) continua vivo e não parece ser desta cópia; não foi encerrado`)
  }
  for (const porta of [estado.portas?.api, estado.portas?.web]) if (porta) await esperarPortaLivre(porta)
}

async function main() {
  if (Number(process.versions.node.split('.')[0]) < 22) falhar(`Node 22 ou superior é necessário (este é o ${process.version}).`)
  const docker = executar('docker', ['info', '--format', '{{.ServerVersion}}'])
  if (docker.status !== 0) falhar('o Docker não está respondendo. Inicie o Docker e rode de novo.')

  const id = idDaCopia()
  log(`Subindo o Balcão (cópia ${id})...`)

  // 1. se esta cópia já subiu antes, encerra o que ela mesma iniciou (nunca mexe em outra cópia)
  const anterior = lerEstado()
  await pararAnterior(anterior)

  // 2. dependências (npm ci, sem alterar lockfile) e Prisma Client
  garantirDependencias((m) => log(`  ${m}`))

  // 3. portas: reaproveita as da subida anterior quando livres; senão procura a próxima livre
  const dbJaRodando = bancoRodando()
  const api = await escolherPorta(anterior?.portas?.api ?? PORTAS_PADRAO.api)
  const web = await escolherPorta(anterior?.portas?.web ?? PORTAS_PADRAO.web, [api])
  const db = dbJaRodando && anterior?.portas?.db ? anterior.portas.db : await escolherPorta(anterior?.portas?.db ?? PORTAS_PADRAO.db, [api, web])

  // 4. banco: um Postgres por cópia (projeto do Compose)
  log(`  banco: subindo o Postgres desta cópia (porta ${db})...`)
  const up = compose(['up', '-d', '--wait'], { DB_PORT: String(db) })
  if (up.status !== 0) falhar(`docker compose falhou:\n${up.stderr || up.stdout}`)

  const databaseUrl = `postgresql://balcao:balcao@127.0.0.1:${db}/balcao`
  const apiUrl = `http://localhost:${api}`
  const webUrl = `http://localhost:${web}`
  mkdirSync(PASTA_ANEXOS, { recursive: true })
  const envApi = { DATABASE_URL: databaseUrl, PORT: String(api), WEB_ORIGIN: webUrl, UPLOAD_DIR: PASTA_ANEXOS }
  const dirApi = path.join(RAIZ, 'api')

  // 5. migrations e seed (idempotentes)
  log('  banco: aplicando migrations e seed...')
  const migra = node([path.join(dirApi, 'node_modules', 'prisma', 'build', 'index.js'), 'migrate', 'deploy'], { cwd: dirApi, env: envApi })
  if (migra.status !== 0) falhar(`prisma migrate deploy falhou:\n${migra.stderr || migra.stdout}`)
  const seed = node([path.join(dirApi, 'node_modules', 'tsx', 'dist', 'cli.mjs'), 'prisma/seed.ts'], { cwd: dirApi, env: envApi })
  if (seed.status !== 0) falhar(`seed falhou:\n${seed.stderr || seed.stdout}`)

  // 6. processos (a API sobe antes do worker). O estado é gravado a cada passo para o down.sh sempre achar o que limpar.
  const estado = {
    id,
    projeto: projetoCompose(),
    iniciadoEm: new Date().toISOString(),
    portas: { api, web, db },
    urls: { api: apiUrl, web: webUrl },
    banco: databaseUrl,
    anexos: PASTA_ANEXOS,
    pids: {},
  }
  gravarEstado(estado)
  const tsx = path.join(dirApi, 'node_modules', 'tsx', 'dist', 'cli.mjs')

  log('  iniciando a API...')
  estado.pids.api = iniciar('api', [tsx, 'src/main.ts'], { cwd: dirApi, env: envApi })
  gravarEstado(estado)
  if (!(await esperarHttp(`${apiUrl}/api/health`))) falhar(`a API não respondeu em ${apiUrl}/api/health.\n${ultimasLinhas('api')}`)

  log('  iniciando o worker de triagem...')
  estado.pids.worker = iniciar('worker', [tsx, 'src/jobs/triage-worker.ts'], { cwd: dirApi, env: envApi })
  gravarEstado(estado)

  log('  iniciando o front...')
  const dirWeb = path.join(RAIZ, 'web')
  estado.pids.web = iniciar('web', [path.join(dirWeb, 'node_modules', 'vite', 'bin', 'vite.js'), '--port', String(web), '--strictPort'], {
    cwd: dirWeb,
    env: { VITE_API_URL: apiUrl },
  })
  gravarEstado(estado)
  if (!(await esperarHttp(webUrl))) falhar(`o front não respondeu em ${webUrl}.\n${ultimasLinhas('web')}`)

  await dormir(1500)
  if (!vivo(estado.pids.worker)) falhar(`o worker terminou logo após subir.\n${ultimasLinhas('worker')}`)

  // 7. hook de pre-commit (docs/adr/0011)
  const hook = executar('git', ['config', 'core.hooksPath', '.githooks'], { cwd: RAIZ })
  const hookMsg = hook.status === 0 ? 'ativo (.githooks/pre-commit: tipos, lint e arquitetura)' : 'não ativado (esta pasta não é um repositório git)'

  log(`
Balcão no ar.
  Front    ${webUrl}
  API      ${apiUrl}   (saúde: ${apiUrl}/api/health)
  Banco    ${databaseUrl}   (Postgres do projeto Compose ${estado.projeto})
  Anexos   ${PASTA_ANEXOS}
  Logs     ${PASTA_LOGS}
  Hook     ${hookMsg}

  Contas: admin@balcao.dev / Admin@123 · agente@balcao.dev / Agente@123 · cliente@balcao.dev / Cliente@123
  Para derrubar: bash scripts/down.sh`)
}

main().catch((e) => falhar(e?.message ?? String(e)))
