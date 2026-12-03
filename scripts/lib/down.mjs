// Derruba só o que a subida desta cópia iniciou: processos registrados e o projeto do Compose desta cópia.
import { rmSync } from 'node:fs'
import { PASTA_ANEXOS, apagarEstado, compose, encerrar, lerEstado, projetoCompose } from './ambiente.mjs'

const limpar = process.argv.includes('--limpar')
const estado = lerEstado()

console.log(`Derrubando o Balcão (cópia ${estado?.id ?? projetoCompose()})...`)

if (estado?.pids) {
  // o front e o worker primeiro, a API por último
  for (const nome of ['web', 'worker', 'api']) {
    const pid = estado.pids[nome]
    if (pid) console.log(`  ${nome}: ${(await encerrar(pid)) ? `encerrado (pid ${pid})` : 'já estava parado'}`)
  }
} else {
  console.log('  nenhum processo registrado.')
}

const r = compose(['down', ...(limpar ? ['--volumes'] : [])])
console.log(r.status === 0 ? `  banco: projeto ${projetoCompose()} derrubado${limpar ? ' (volume apagado)' : ' (dados mantidos)'}` : `  banco: ${r.stderr.trim() || 'docker compose down falhou'}`)

if (limpar) rmSync(PASTA_ANEXOS, { recursive: true, force: true })
apagarEstado()
console.log('Pronto.')
process.exit(r.status === 0 ? 0 : 1)
