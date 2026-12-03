import { prisma } from './prisma'
import { TicketCategory, TicketPriority, TicketStatus } from '../domain/ticket'

type Contagem<T> = { chave: T; total: number }

export interface StatsRepository {
  contarPorStatus(): Promise<Contagem<TicketStatus>[]>
  contarPorCategoria(): Promise<Contagem<TicketCategory | null>[]>
  contarPorPrioridade(): Promise<Contagem<TicketPriority | null>[]>
}

class PrismaStatsRepository implements StatsRepository {
  async contarPorStatus() {
    const linhas = await prisma.ticket.groupBy({ by: ['status'], _count: { _all: true } })
    return linhas.map((l) => ({ chave: l.status, total: l._count._all }))
  }

  async contarPorCategoria() {
    const linhas = await prisma.ticket.groupBy({ by: ['category'], _count: { _all: true } })
    return linhas.map((l) => ({ chave: l.category, total: l._count._all }))
  }

  async contarPorPrioridade() {
    const linhas = await prisma.ticket.groupBy({ by: ['priority'], _count: { _all: true } })
    return linhas.map((l) => ({ chave: l.priority, total: l._count._all }))
  }
}

export const statsRepository: StatsRepository = new PrismaStatsRepository()
