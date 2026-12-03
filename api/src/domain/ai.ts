import type { TicketCategory, TicketPriority } from './ticket'

export interface Classification {
  category: TicketCategory
  priority: TicketPriority
}

/** Porta para a IA. A implementação (fake ou OpenAI) vive em integrations/. */
export interface AiClient {
  classify(ticket: { title: string; description: string }): Promise<Classification>
  suggestReply(input: { customerName: string; title: string; description: string }): Promise<string>
}
