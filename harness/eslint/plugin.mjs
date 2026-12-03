// Regras ESLint próprias do Balcão (ver docs/adr/0012-regras-proprias.md e docs/adr/0007-ferramentas-de-gate.md).
// O ID da regra de gate (G5, G12) está no nome da regra; o orquestrador (scripts/lib/gates.mjs) usa isso para montar a lista final.

function nomeDaPropriedade(node) {
  if (!node.computed) return node.property.name
  return node.property.type === 'Literal' ? node.property.value : null
}

function ehProcess(node) {
  if (node.type === 'Identifier') return node.name === 'process'
  // globalThis.process
  return node.type === 'MemberExpression' && nomeDaPropriedade(node) === 'process'
}

function ehOrigemDeEnv(node) {
  return ehProcess(node) || node.type === 'MetaProperty'
}

const g5 = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      env: '[G5] leitura direta de variável de ambiente fora de config/. Leia de config/ e injete o valor.',
    },
  },
  create(context) {
    return {
      // process.env, process['env'], globalThis.process.env, import.meta.env
      MemberExpression(node) {
        if (nomeDaPropriedade(node) === 'env' && ehOrigemDeEnv(node.object)) {
          context.report({ node, messageId: 'env' })
        }
      },
      // const { env } = process  /  const { env } = import.meta
      VariableDeclarator(node) {
        if (node.id.type !== 'ObjectPattern' || !node.init || !ehOrigemDeEnv(node.init)) return
        const pega = node.id.properties.some(
          (p) => p.type === 'Property' && (p.key.name === 'env' || p.key.value === 'env'),
        )
        if (pega) context.report({ node, messageId: 'env' })
      },
      // import { env } from 'node:process'
      ImportDeclaration(node) {
        if (node.source.value !== 'process' && node.source.value !== 'node:process') return
        const pega = node.specifiers.some((s) => s.type === 'ImportSpecifier' && s.imported.name === 'env')
        if (pega) context.report({ node, messageId: 'env' })
      },
    }
  },
}

const ENDERECO_FIXO = /localhost|127\.0\.0\.1|0\.0\.0\.0|\/tmp\//i

const g12 = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      endereco: '[G12] endereço fixo ("{{ texto }}") fora de config/. Endereços, portas e pastas vêm da configuração.',
    },
  },
  create(context) {
    function confere(node, texto) {
      if (ENDERECO_FIXO.test(texto)) {
        context.report({ node, messageId: 'endereco', data: { texto: texto.slice(0, 40) } })
      }
    }
    return {
      Literal(node) {
        if (typeof node.value === 'string') confere(node, node.value)
      },
      TemplateElement(node) {
        confere(node, node.value.cooked ?? node.value.raw)
      },
    }
  },
}

export default {
  meta: { name: 'balcao' },
  rules: {
    'g5-env-so-em-config': g5,
    'g12-sem-endereco-fixo': g12,
  },
}
