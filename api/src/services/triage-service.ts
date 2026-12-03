import { AiClient } from '../domain/ai'
import { TicketRepository } from '../repositories/ticket-repository'

const BATCH_SIZE = 10

export class TriageService {
  constructor(
    private tickets: TicketRepository,
    private ai: AiClient,
    private log: (message: string) => void = console.log,
  ) {}

  /** Tria os chamados pendentes (até 10, do mais antigo para o mais novo). */
  async runOnce() {
    const pending = await this.tickets.findPendingTriage(BATCH_SIZE)

    for (const ticket of pending) {
      try {
        const result = await this.ai.classify(ticket)
        await this.tickets.update(ticket.id, { category: result.category, priority: result.priority, triageStatus: 'done' })
        this.log(`chamado ${ticket.id} triado: ${result.category}/${result.priority}`)
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err)
        this.log(`falha na triagem do chamado ${ticket.id}: ${message}`)
        await this.tickets.update(ticket.id, { triageStatus: 'failed' })
      }
    }
  }
}
