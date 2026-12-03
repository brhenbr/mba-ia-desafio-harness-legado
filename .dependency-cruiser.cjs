// Gates G4, G6, G7, G8, G9 e G13 (regras de dependência). Ver docs/adr/0007.
// tsPreCompilationDeps: true faz o dependency-cruiser enxergar também os imports só de tipo
// (G6, G8 e G9 contam esses imports). Sem essa opção eles seriam ignorados em silêncio.
// O nome de cada regra começa com o ID do gate; o orquestrador usa isso para montar a lista final.

const NPM = (nome) => `(^|node_modules/)(@types/)?${nome}(/|$)`

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'G4-http-nao-importa-repositorio',
      comment: 'http/ não conhece persistência: nada de repositories/ nem @prisma/client.',
      severity: 'error',
      from: { path: '^api/src/http/' },
      to: { path: ['^api/src/repositories/', NPM('@prisma/client')] },
    },
    {
      name: 'G6-servico-nao-conhece-http',
      comment: 'services/ não importa express, multer nem http/, nem só de tipo.',
      severity: 'error',
      from: { path: '^api/src/services/' },
      to: { path: ['^api/src/http/', NPM('express'), NPM('express-serve-static-core'), NPM('multer')] },
    },
    {
      name: 'G7-openai-so-em-integrations',
      comment: 'O pacote openai só é importado em integrations/.',
      severity: 'error',
      from: { path: '^api/src/', pathNot: '^api/src/integrations/' },
      to: { path: NPM('openai') },
    },
    {
      name: 'G8-front-nao-importa-api',
      comment: 'web/ não importa arquivos de api/, nem só de tipo.',
      severity: 'error',
      from: { path: '^web/' },
      to: { path: '^api/' },
    },
    {
      name: 'G9-sem-ciclo',
      comment: 'Nenhum import circular (inclusive só de tipo).',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
    {
      name: 'G13-prisma-so-em-repositories',
      comment: '@prisma/client só em api/src/repositories/.',
      severity: 'error',
      from: { path: '^api/src/', pathNot: '^api/src/repositories/' },
      to: { path: NPM('@prisma/client') },
    },
  ],
  options: {
    tsPreCompilationDeps: true,
    doNotFollow: { path: 'node_modules' },
    moduleSystems: ['es6', 'cjs'],
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types'],
      extensions: ['.ts', '.tsx', '.d.ts', '.js', '.jsx', '.mjs', '.cjs', '.json'],
    },
  },
}
