import { env } from '../config/env'
import { createContainer } from '../container'

const { triageService } = createContainer(env)
const interval = env.TRIAGE_INTERVAL_MS

async function loop() {
  try {
    await triageService.runOnce()
  } catch (err) {
    console.log('erro no worker', err)
  }
  setTimeout(loop, interval)
}

console.log(`worker de triagem rodando a cada ${interval}ms`)
loop()
