// Único lugar da API que lê process.env (gate G5). Os valores padrão também vivem aqui:
// sem nenhuma variável, o comportamento é o do Balcão original (ver docs/adr/0004).
import path from 'node:path'
import { z } from 'zod'

try {
  process.loadEnvFile('.env')
} catch {
  // sem .env: vale o ambiente do processo (é o caso da subida por scripts/up.sh)
}

const schema = z.object({
  DATABASE_URL: z.string().min(1),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  JWT_SECRET: z.string().min(1).default('dev-secret'),
  AI_MODE: z.string().default('fake'),
  OPENAI_API_KEY: z.string().optional(),
  UPLOAD_DIR: z
    .string()
    .min(1)
    .default('/tmp/balcao/uploads')
    .transform((dir) => path.resolve(dir)),
  WEB_ORIGIN: z.string().min(1).default('http://localhost:5173'),
  TRIAGE_INTERVAL_MS: z.coerce.number().positive().default(2000),
})

// variável vazia (ex.: OPENAI_API_KEY=) vale como ausente, como no código original (`valor || padrão`)
const preenchidas = Object.fromEntries(Object.entries(process.env).filter(([, valor]) => valor !== ''))

export type Env = z.infer<typeof schema>
export const env: Env = schema.parse(preenchidas)
