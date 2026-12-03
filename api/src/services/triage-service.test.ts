import { describe, expect, it } from 'vitest'
import { TriageService } from './triage-service'
import { AiClient } from '../domain/ai'
import { Ticket } from '../domain/ticket'
import { TicketRepository, TicketUpdate } from '../repositories/ticket-repository'

function repo(pending: Ticket[]) {
  const updates: { id: string; data: TicketUpdate }[] = []
  const repository = {
    findPendingTriage: async () => pending,
    update: async (id: string, data: TicketUpdate) => {
      updates.push({ id, data })
      return pending[0]
    },
  } as unknown as TicketRepository
  return { repository, updates }
}

const t = (id: string, title: string) => ({ id, title, description: 'descrição longa o bastante' }) as Ticket
const ai: AiClient = {
  classify: async (ticket) => {
    if (ticket.title.includes('[falha-ia]')) throw new Error('classificacao falhou')
    return { category: 'billing', priority: 'urgent' }
  },
  suggestReply: async () => '',
}

describe('TriageService', () => {
  it('grava categoria e prioridade e marca como feito', async () => {
    const { repository, updates } = repo([t('1', 'Fatura em dobro')])
    const logs: string[] = []
    await new TriageService(repository, ai, (m) => logs.push(m)).runOnce()
    expect(updates).toEqual([{ id: '1', data: { category: 'billing', priority: 'urgent', triageStatus: 'done' } }])
    expect(logs).toEqual(['chamado 1 triado: billing/urgent'])
  })

  it('marca como failed quando a IA falha e segue para o próximo', async () => {
    const { repository, updates } = repo([t('1', 'x [falha-ia]'), t('2', 'Fatura')])
    const logs: string[] = []
    await new TriageService(repository, ai, (m) => logs.push(m)).runOnce()
    expect(updates.map((u) => [u.id, u.data.triageStatus])).toEqual([
      ['1', 'failed'],
      ['2', 'done'],
    ])
    expect(logs[0]).toBe('falha na triagem do chamado 1: classificacao falhou')
  })
})
