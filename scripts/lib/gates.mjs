// Orquestrador dos gates (ver docs/adr/0007 e docs/adr/0008).
// Roda todas as verificações, sem parar na primeira falha, e termina com a lista final:
//   G4 api/src/http/routes/stats.ts
//   G10 api/package.json lodash
// Sai com código 1 se houver qualquer violação, ou se uma ferramenta falhar sem dar resultado utilizável.
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { RAIZ, garantirDependencias, node, rel } from './comum.mjs'

const NOMES = {
  G1: 'tipos (tsc)',
  G2: 'lint (ESLint)',
  G3: 'testes unitários (Vitest)',
  G4: 'http não acessa persistência',
  G5: 'env só em config/',
  G6: 'serviço não conhece http/express',
  G7: 'openai só em integrations/',
  G8: 'front não importa api/',
  G9: 'sem import circular',
  G10: 'código morto (knip)',
  G11: 'sem comentário de supressão',
  G12: 'sem endereço fixo fora de config/',
  G13: 'Prisma só em repositories/',
}

const ARGS = process.argv.slice(2)
const RAPIDO = ARGS.includes('--rapido')
const SEM_INSTALAR = ARGS.includes('--sem-instalar')
const REGRAS = ARGS.filter((a) => /^G\d+$/i.test(a)).map((a) => a.toUpperCase())
const idNumero = (id) => Number(id.slice(1))

/** Um gate só entra na rodada se foi pedido (ou se nenhum foi pedido) e se não é lento demais para o modo rápido. */
const LENTOS = new Set(['G3', 'G10'])
function querRodar(ids) {
  if (REGRAS.length > 0) return ids.some((id) => REGRAS.includes(id))
  if (RAPIDO) return ids.some((id) => !LENTOS.has(id))
  return true
}

const violacoes = [] // { id, arquivo, extra, detalhe }
const falhasDeFerramenta = []
const ferramentasRodadas = []
const tmp = mkdtempSync(path.join(tmpdir(), 'balcao-gates-'))

function viola(id, arquivo, { extra = '', detalhe = '' } = {}) {
  violacoes.push({ id, arquivo, extra, detalhe })
}

function ferramentaFalhou(nome, motivo) {
  falhasDeFerramenta.push({ nome, motivo: motivo.trim().split('\n').slice(0, 12).join('\n') })
}

function jsonDe(texto) {
  const i = texto.indexOf('{')
  const j = texto.indexOf('[')
  const inicio = i === -1 ? j : j === -1 ? i : Math.min(i, j)
  if (inicio === -1) return null
  try {
    return JSON.parse(texto.slice(inicio))
  } catch {
    return null
  }
}

// ---------------------------------------------------------------- G1: tipos
function g1Tipos() {
  for (const pacote of ['api', 'web']) {
    const dir = path.join(RAIZ, pacote)
    const r = node([path.join(dir, 'node_modules', 'typescript', 'bin', 'tsc'), '--noEmit', '-p', '.', '--pretty', 'false'], { cwd: dir })
    if (r.status === 0) continue
    let achou = false
    for (const linha of r.stdout.split(/\r?\n/)) {
      const m = linha.match(/^(.+?)\((\d+),\d+\): error (TS\d+): (.*)$/)
      if (m) {
        achou = true
        viola('G1', `${pacote}/${m[1].replace(/\\/g, '/')}`, { detalhe: `linha ${m[2]} ${m[3]}: ${m[4]}` })
      } else if (/error TS\d+/.test(linha)) {
        achou = true
        viola('G1', `${pacote}/tsconfig.json`, { detalhe: linha.trim() })
      }
    }
    if (!achou) ferramentaFalhou(`tsc (${pacote})`, r.stderr || r.stdout || 'sem saída')
  }
}

// ---------------------------------------------------------------- G2, G5, G12: ESLint
const ALVOS_ESLINT = ['api/src', 'api/prisma', 'api/test', 'web/src', 'web/vite.config.ts']

function idDaRegraEslint(ruleId) {
  if (ruleId === 'balcao/g5-env-so-em-config') return 'G5'
  if (ruleId === 'balcao/g12-sem-endereco-fixo') return 'G12'
  return 'G2'
}

function lint() {
  const saida = path.join(tmp, 'eslint.json')
  const r = node(
    [path.join(RAIZ, 'node_modules', 'eslint', 'bin', 'eslint.js'), '-f', 'json', '-o', saida, '--max-warnings', '0', ...ALVOS_ESLINT],
    { cwd: RAIZ },
  )
  let resultado
  try {
    resultado = JSON.parse(readFileSync(saida, 'utf8'))
  } catch {
    ferramentaFalhou('eslint', r.stderr || r.stdout || 'sem saída')
    return
  }
  for (const arq of resultado) {
    for (const m of arq.messages) {
      viola(idDaRegraEslint(m.ruleId), rel(arq.filePath), {
        detalhe: `linha ${m.line} ${m.ruleId ?? 'erro de sintaxe'}: ${m.message}`,
      })
    }
  }
}

// ---------------------------------------------------------------- G4, G6-G9, G13: dependency-cruiser
function arquitetura() {
  const r = node(
    [path.join(RAIZ, 'node_modules', 'dependency-cruiser', 'bin', 'dependency-cruiser.mjs'), 'api/src', 'web/src', '-c', '.dependency-cruiser.cjs', '-T', 'json'],
    { cwd: RAIZ },
  )
  const j = jsonDe(r.stdout)
  if (!j?.summary?.violations) {
    ferramentaFalhou('dependency-cruiser', r.stderr || r.stdout || 'sem saída')
    return
  }
  for (const v of j.summary.violations) {
    const id = v.rule.name.split('-')[0].toUpperCase()
    if (v.cycle) {
      // ciclo: uma linha para cada arquivo que participa dele
      const nomes = new Set([v.from, ...v.cycle.map((c) => c.name)])
      for (const arquivo of nomes) viola(id, arquivo, { detalhe: `ciclo: ${[...nomes].join(' -> ')}` })
    } else {
      viola(id, v.from, { detalhe: `importa ${v.to}` })
    }
  }
}

// ---------------------------------------------------------------- G11: supressões
const PADRAO_SUPRESSAO = /eslint-disable|@ts-ignore|@ts-expect-error|@ts-nocheck/

function* arquivosDe(dir) {
  for (const nome of readdirSync(dir)) {
    if (nome === 'node_modules' || nome === 'dist') continue
    const abs = path.join(dir, nome)
    if (statSync(abs).isDirectory()) yield* arquivosDe(abs)
    else if (/\.(ts|tsx|mts|cts|js|jsx|mjs|cjs)$/.test(nome)) yield abs
  }
}

function supressoes() {
  for (const pasta of ['api/src', 'web/src']) {
    for (const arq of arquivosDe(path.join(RAIZ, pasta))) {
      const linhas = readFileSync(arq, 'utf8').split(/\r?\n/)
      linhas.forEach((linha, i) => {
        if (PADRAO_SUPRESSAO.test(linha)) viola('G11', rel(arq), { detalhe: `linha ${i + 1}: ${linha.trim()}` })
      })
    }
  }
}

// ---------------------------------------------------------------- G3: testes
function testes() {
  const dir = path.join(RAIZ, 'api')
  const saida = path.join(tmp, 'vitest.json')
  const r = node(
    [path.join(dir, 'node_modules', 'vitest', 'vitest.mjs'), 'run', '--reporter=json', `--outputFile=${saida}`, '--passWithNoTests'],
    { cwd: dir },
  )
  let j
  try {
    j = JSON.parse(readFileSync(saida, 'utf8'))
  } catch {
    ferramentaFalhou('vitest', r.stderr || r.stdout || 'sem saída')
    return
  }
  for (const arq of j.testResults ?? []) {
    if (arq.status === 'passed') continue
    const falhos = (arq.assertionResults ?? []).filter((t) => t.status === 'failed').map((t) => t.fullName)
    viola('G3', rel(arq.name), { detalhe: falhos.length ? `falhou: ${falhos.join('; ')}` : (arq.message || 'falha ao carregar o arquivo').split('\n')[0] })
  }
  if (r.status !== 0 && !violacoes.some((v) => v.id === 'G3')) ferramentaFalhou('vitest', r.stderr || r.stdout || 'saiu com erro')
}

// ---------------------------------------------------------------- G10: código morto
function codigoMorto() {
  for (const pacote of ['api', 'web']) {
    const dir = path.join(RAIZ, pacote)
    const r = node([path.join(RAIZ, 'node_modules', 'knip', 'bin', 'knip.js'), '--reporter', 'json', '--no-progress'], { cwd: dir })
    const j = jsonDe(r.stdout)
    if (!j?.issues) {
      if (r.status !== 0) ferramentaFalhou(`knip (${pacote})`, r.stderr || r.stdout || 'sem saída')
      continue
    }
    for (const issue of j.issues) {
      const arquivo = `${pacote}/${issue.file}`
      for (const f of issue.files ?? []) viola('G10', `${pacote}/${f.name}`, { detalhe: 'arquivo sem uso' })
      for (const d of [...(issue.dependencies ?? []), ...(issue.devDependencies ?? [])]) {
        viola('G10', arquivo, { extra: d.name, detalhe: `dependência sem uso: ${d.name}` })
      }
      for (const e of issue.exports ?? []) viola('G10', arquivo, { extra: e.name, detalhe: `export sem uso: ${e.name}` })
      for (const t of issue.types ?? []) viola('G10', arquivo, { extra: t.name, detalhe: `tipo exportado sem uso: ${t.name}` })
      for (const m of issue.enumMembers ?? []) viola('G10', arquivo, { extra: m.name, detalhe: `membro de enum sem uso: ${m.name}` })
    }
  }
}

// ---------------------------------------------------------------- execução
const ETAPAS = [
  { ids: ['G1'], nome: 'tipos', roda: g1Tipos },
  { ids: ['G2', 'G5', 'G12'], nome: 'lint', roda: lint },
  { ids: ['G4', 'G6', 'G7', 'G8', 'G9', 'G13'], nome: 'arquitetura', roda: arquitetura },
  { ids: ['G11'], nome: 'supressões', roda: supressoes },
  { ids: ['G3'], nome: 'testes', roda: testes },
  { ids: ['G10'], nome: 'código morto', roda: codigoMorto },
]

function main() {
  console.log(`Gates do Balcão${RAPIDO ? ' (modo rápido: sem G3 e G10)' : ''}${REGRAS.length ? ` (só ${REGRAS.join(', ')})` : ''}`)
  if (!SEM_INSTALAR) {
    try {
      garantirDependencias((m) => console.log(`  ${m}`))
    } catch (e) {
      console.log(`GX instalação das dependências falhou\n${e.message}`)
      process.exit(1)
    }
  }

  for (const etapa of ETAPAS) {
    if (!querRodar(etapa.ids)) continue
    const antes = violacoes.length
    const inicio = Date.now()
    try {
      etapa.roda()
    } catch (e) {
      ferramentaFalhou(etapa.nome, String(e?.stack ?? e))
    }
    ferramentasRodadas.push(etapa.nome)
    const n = violacoes.slice(antes).length
    console.log(`  ${etapa.nome.padEnd(13)} ${n === 0 ? 'ok' : `${n} violação(ões)`}  (${((Date.now() - inicio) / 1000).toFixed(1)}s)`)
  }

  rmSync(tmp, { recursive: true, force: true })

  // Só entram na lista as regras pedidas (G5 e G12 vêm junto com o lint, por exemplo).
  const finais = violacoes.filter((v) => REGRAS.length === 0 || REGRAS.includes(v.id))
  const unicas = new Map()
  for (const v of finais) {
    const linha = `${v.id} ${v.arquivo}${v.extra ? ` ${v.extra}` : ''}`
    if (!unicas.has(linha)) unicas.set(linha, { ...v, linha })
  }
  const ordenadas = [...unicas.values()].sort(
    (a, b) => idNumero(a.id) - idNumero(b.id) || a.arquivo.localeCompare(b.arquivo) || a.extra.localeCompare(b.extra),
  )

  if (ordenadas.length > 0) {
    console.log('\nDETALHES')
    for (const v of finais.sort((a, b) => idNumero(a.id) - idNumero(b.id) || a.arquivo.localeCompare(b.arquivo))) {
      if (v.detalhe) console.log(`  ${v.id} ${v.arquivo}: ${v.detalhe}`)
    }
  }
  for (const f of falhasDeFerramenta) console.log(`\nFERRAMENTA SEM RESULTADO: ${f.nome}\n${f.motivo}`)

  const regras = [...new Set(ordenadas.map((v) => v.id))]
  if (ordenadas.length === 0 && falhasDeFerramenta.length === 0) {
    console.log('\nGATES OK: nenhuma violação.')
    process.exit(0)
  }

  console.log(`\nGATES FALHARAM: ${ordenadas.length} violação(ões) em ${regras.length} regra(s)${falhasDeFerramenta.length ? `, ${falhasDeFerramenta.length} ferramenta(s) sem resultado` : ''}`)
  for (const f of falhasDeFerramenta) console.log(`GX ${f.nome} falhou sem resultado utilizável`)
  for (const id of regras) console.log(`  ${id} = ${NOMES[id] ?? ''}`)
  console.log('')
  for (const v of ordenadas) console.log(v.linha)
  process.exit(1)
}

main()
