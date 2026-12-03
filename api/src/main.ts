import { env } from './config/env'
import { createContainer } from './container'
import { createApp } from './http/app'

const app = createApp({
  ...createContainer(env),
  jwtSecret: env.JWT_SECRET,
  webOrigin: env.WEB_ORIGIN,
})

app.listen(env.PORT, () => {
  console.log(`API rodando na porta ${env.PORT}`)
})
