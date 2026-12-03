import express from 'express'
import cors from 'cors'
import { AuthService } from '../services/auth-service'
import { AttachmentService } from '../services/attachment-service'
import { StatsService } from '../services/stats-service'
import { SuggestionService } from '../services/suggestion-service'
import { TicketService } from '../services/ticket-service'
import { errorHandler, notFoundHandler } from './errors'
import { createAuth } from './middlewares/auth'
import { attachmentRoutes } from './routes/attachments'
import { authRoutes } from './routes/auth'
import { healthRoutes } from './routes/health'
import { statsRoutes } from './routes/stats'
import { ticketRoutes } from './routes/tickets'

type AppDeps = {
  authService: AuthService
  ticketService: TicketService
  attachmentService: AttachmentService
  statsService: StatsService
  suggestionService: SuggestionService
  checkDatabase: () => Promise<void>
  jwtSecret: string
  webOrigin: string
}

export function createApp(deps: AppDeps) {
  const app = express()
  const auth = createAuth(deps.jwtSecret)

  app.use(cors({ origin: deps.webOrigin }))
  app.use(express.json())

  app.use('/api/health', healthRoutes(deps.checkDatabase))
  app.use('/api/auth', authRoutes(deps.authService, auth))
  app.use('/api/tickets', ticketRoutes(deps.ticketService, deps.attachmentService, deps.suggestionService, auth))
  app.use('/api/attachments', attachmentRoutes(deps.attachmentService, auth))
  app.use('/api/stats', statsRoutes(deps.statsService, auth))

  app.use(notFoundHandler)
  app.use(errorHandler)

  return app
}
