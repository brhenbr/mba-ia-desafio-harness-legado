// Composition root da API: o único lugar que liga repositórios, integrações e serviços (ver docs/adr/0005).
// main.ts e jobs/triage-worker.ts são os pontos de entrada; só eles leem a configuração.
import type { Env } from './config/env'
import { createAiClient } from './integrations/ai-client'
import { attachmentRepository } from './repositories/attachment-repository'
import { healthRepository } from './repositories/health-repository'
import { replyRepository } from './repositories/reply-repository'
import { statsRepository } from './repositories/stats-repository'
import { ticketRepository } from './repositories/ticket-repository'
import { userRepository } from './repositories/user-repository'
import { AttachmentService } from './services/attachment-service'
import { AuthService } from './services/auth-service'
import { StatsService } from './services/stats-service'
import { SuggestionService } from './services/suggestion-service'
import { TicketService } from './services/ticket-service'
import { TriageService } from './services/triage-service'

export function createContainer(config: Env) {
  const ai = createAiClient({
    mode: config.AI_MODE === 'openai' ? 'openai' : 'fake',
    openaiApiKey: config.OPENAI_API_KEY,
  })
  const ticketService = new TicketService(ticketRepository, replyRepository)

  return {
    authService: new AuthService(userRepository),
    ticketService,
    attachmentService: new AttachmentService(attachmentRepository, ticketService, config.UPLOAD_DIR),
    statsService: new StatsService(statsRepository),
    suggestionService: new SuggestionService(ticketService, userRepository, ai),
    triageService: new TriageService(ticketRepository, ai),
    checkDatabase: () => healthRepository.ping(),
  }
}
