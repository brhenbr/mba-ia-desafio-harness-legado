// Estado e isolamento por cópia (docs/adr/0002 e docs/adr/0003): id da cópia, portas livres, processos e estado em .balcao/.
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import net from 'node:net'
import path from 'node:path'
import { RAIZ, executar } from './comum.mjs'

export const PASTA = path.join(RAIZ, '.balcao')
export const ARQUIVO_ESTADO = path.join(PASTA, 'estado.json')
export const PASTA_LOGS = path.join(PASTA, 'logs')
export const PASTA_ANEXOS = path.join(PASTA, 'anexos')

/** Portas iniciais (as do Balcão original). A 3000 é de outro sistema da empresa e nunca é usada. */
export const PORTAS_PADRAO = { api: 4000, web: 5173, db: 5432 }
const PORTAS_PROIBIDAS = new Set([3000])

/** Id estável da cópia: nome da pasta + hash curto do caminho absoluto. Diferente entre worktrees. */
export function idDaCopia() {
  const nome = path.basename(RAIZ).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30) || 'balcao'
  const hash = createHash('sha1').update(path.resolve(RAIZ)).digest('hex').slice(0, 6)
  return `${nome}-${hash}`
}

export const projetoCompose = () => `balcao-${idDaCopia()}`

export function lerEstado() {
  try {
    return JSON.parse(readFileSync(ARQUIVO_ESTADO, 'utf8'))
  } catch {
    return null
  }
}

export function gravarEstado(estado) {
  mkdirSync(PASTA, { recursive: true })
  writeFileSync(ARQUIVO_ESTADO, JSON.stringify(estado, null, 2) + '\n')
}

export function apagarEstado() {
  rmSync(ARQUIVO_ESTADO, { force: true })
}

// ---------------------------------------------------------------- portas
function conecta(porta, host) {
  return new Promise((resolve) => {
    const s = net.connect({ port: porta, host })
    s.setTimeout(500)
    s.once('connect', () => (s.destroy(), resolve(true)))
    s.once('timeout', () => (s.destroy(), resolve(false)))
    s.once('error', () => resolve(false))
  })
}

function escuta(porta) {
  return new Promise((resolve) => {
    const s = net.createServer()
    s.once('error', () => resolve(false))
    s.listen(porta, () => s.close(() => resolve(true)))
  })
}

export async function portaLivre(porta) {
  if (PORTAS_PROIBIDAS.has(porta)) return false
  if ((await conecta(porta, '127.0.0.1')) || (await conecta(porta, '::1'))) return false
  return escuta(porta)
}

/** Primeira porta livre a partir de `preferida`, fora das já reservadas nesta subida. */
export async function escolherPorta(preferida, reservadas = []) {
  for (let p = preferida; p < preferida + 500; p++) {
    if (!reservadas.includes(p) && (await portaLivre(p))) return p
  }
  throw new Error(`nenhuma porta livre a partir de ${preferida}`)
}

export async function esperarPortaLivre(porta, ms = 8000) {
  const fim = Date.now() + ms
  while (Date.now() < fim) {
    if (await portaLivre(porta)) return true
    await dormir(200)
  }
  return false
}

export const dormir = (ms) => new Promise((r) => setTimeout(r, ms))

// ---------------------------------------------------------------- processos
export function vivo(pid) {
  if (!pid) return false
  try {
    process.kill(pid, 0)
    return true
  } catch (e) {
    return e.code === 'EPERM'
  }
}

/**
 * Evita matar um PID reaproveitado por outro programa depois de um reinício da máquina: só encerra se a linha de
 * comando é um node desta cópia. No Linux o nome do processo (`comm`) do Node é "MainThread", por isso a checagem
 * usa a linha de comando inteira (`args`), que contém o caminho da cópia.
 */
function ehProcessoDestaCopia(pid) {
  if (process.platform === 'win32') {
    return executar('tasklist', ['/FI', `PID eq ${pid}`, '/FO', 'CSV', '/NH']).stdout.toLowerCase().includes('node.exe')
  }
  const r = executar('ps', ['-o', 'args=', '-p', String(pid)])
  if (r.erro) return true // sem `ps` no sistema: confia no PID registrado
  return r.stdout.includes('node') && r.stdout.includes(RAIZ)
}

/** Encerra o processo e todos os filhos (o tsx e o npm criam filhos). */
export async function encerrar(pid) {
  if (!vivo(pid) || !ehProcessoDestaCopia(pid)) return false
  if (process.platform === 'win32') {
    executar('taskkill', ['/PID', String(pid), '/T', '/F'])
  } else {
    for (const sinal of ['SIGTERM', 'SIGKILL']) {
      try {
        process.kill(-pid, sinal) // grupo de processos: o filho foi iniciado com detached
      } catch {
        try {
          process.kill(pid, sinal)
        } catch {
          /* já terminou */
        }
      }
      for (let i = 0; i < 15 && vivo(pid); i++) await dormir(200)
      if (!vivo(pid)) break
    }
  }
  return true
}

/** Inicia um processo Node em segundo plano, com saída no arquivo de log. Devolve o PID. */
export function iniciar(nome, args, { cwd, env }) {
  mkdirSync(PASTA_LOGS, { recursive: true })
  const log = openSync(path.join(PASTA_LOGS, `${nome}.log`), 'w')
  const filho = spawn(process.execPath, args, {
    cwd,
    env: { ...process.env, ...env },
    detached: true,
    stdio: ['ignore', log, log],
    windowsHide: true,
  })
  filho.unref()
  closeSync(log)
  return filho.pid
}

export async function esperarHttp(url, ms = 90000) {
  const fim = Date.now() + ms
  while (Date.now() < fim) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(2000) })
      if (r.ok) return true
    } catch {
      /* ainda subindo */
    }
    await dormir(500)
  }
  return false
}

export function ultimasLinhas(nome, n = 15) {
  const arq = path.join(PASTA_LOGS, `${nome}.log`)
  if (!existsSync(arq)) return '(sem log)'
  return readFileSync(arq, 'utf8').trim().split('\n').slice(-n).join('\n')
}

// ---------------------------------------------------------------- docker compose
export function compose(args, env = {}) {
  return executar('docker', ['compose', '-p', projetoCompose(), '-f', path.join(RAIZ, 'docker-compose.yml'), ...args], { cwd: RAIZ, env })
}

export function bancoRodando() {
  return compose(['ps', '--status', 'running', '-q', 'db']).stdout.trim().length > 0
}
