// Utilitários compartilhados pelos scripts de subida, derrubada e gates (ver docs/adr/0001).
import { spawnSync } from 'node:child_process'
import { existsSync, statSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')

/** Caminho relativo à raiz do repositório, sempre com "/". */
export function rel(absoluto) {
  return path.relative(RAIZ, absoluto).split(path.sep).join('/')
}

/** Executa um comando e devolve { status, stdout, stderr }. Nunca lança por status ≠ 0. */
export function executar(comando, args, { cwd = RAIZ, env, herdar = false } = {}) {
  const r = spawnSync(comando, args, {
    cwd,
    env: { ...process.env, ...env },
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
    windowsHide: true,
    stdio: herdar ? 'inherit' : 'pipe',
    // No Windows o npm é um .cmd e precisa de shell; nos demais sistemas nunca usamos shell.
    shell: process.platform === 'win32' && comando === 'npm',
  })
  return { status: r.status ?? 1, stdout: r.stdout ?? '', stderr: r.stderr ?? '', erro: r.error }
}

/** Roda um script JavaScript com o mesmo Node que está executando este processo. */
export function node(args, opcoes) {
  return executar(process.execPath, args, opcoes)
}

export function npm(args, opcoes) {
  return executar('npm', args, opcoes)
}

/**
 * Garante as dependências instaladas sem alterar lockfile (npm ci) e o Prisma Client gerado.
 * O npm 11 não executa scripts de instalação, então o `prisma generate` é sempre explícito (ADR-0013).
 */
export function garantirDependencias(log = console.log) {
  for (const pasta of ['.', 'api', 'web']) {
    const dir = path.join(RAIZ, pasta)
    const instalado = path.join(dir, 'node_modules', '.package-lock.json')
    // reinstala se nunca instalou ou se o lockfile é mais novo que a última instalação (ex.: depois de um git pull)
    if (existsSync(instalado) && statSync(instalado).mtimeMs >= statSync(path.join(dir, 'package-lock.json')).mtimeMs) continue
    log(`instalando dependências em ${pasta === '.' ? 'raiz' : pasta} (npm ci)...`)
    const r = npm(['ci', '--no-audit', '--no-fund'], { cwd: dir })
    if (r.status !== 0) throw new Error(`npm ci falhou em ${pasta}:\n${r.stderr || r.stdout}`)
  }
  garantirPrismaClient(log)
}

export function garantirPrismaClient(log = console.log) {
  const api = path.join(RAIZ, 'api')
  if (existsSync(path.join(api, 'node_modules', '.prisma', 'client', 'schema.prisma'))) return
  log('gerando o Prisma Client (prisma generate)...')
  const r = node([path.join(api, 'node_modules', 'prisma', 'build', 'index.js'), 'generate'], { cwd: api })
  if (r.status !== 0) throw new Error(`prisma generate falhou:\n${r.stderr || r.stdout}`)
}
