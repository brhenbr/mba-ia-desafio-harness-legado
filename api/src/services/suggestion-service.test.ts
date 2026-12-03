import { describe, expect, it } from 'vitest'
import { SuggestionService } from './suggestion-service'
import { TicketService } from './ticket-service'
import { AiClient } from '../domain/ai'
import { Ticket } from '../domain/ticket'
import { User } from '../domain/user'
import { UserRepository } from '../repositories/user-repository'

const ticket = { id: 't1', customerId: 'c1', title: 'Erro no login', description: 'Não entra' } as Ticket
const tickets = { getById: async () => ticket } as unknown as TicketService
const ai: AiClient = {
  classify: async () => ({ category: 'other', priority: 'medium' }),
  suggestReply: async (i) => `resposta para ${i.customerName}: ${i.title}`,
}
const users = (user: User | null): UserRepository => ({
  findById: async () => user,
  findByEmail: async () => null,
  create: async () => {
    throw new Error('não usado')
  },
})

describe('SuggestionService', () => {
  it('não deixa cliente pedir sugestão', async () => {
    const service = new SuggestionService(tickets, users(null), ai)
    await expect(service.suggestReply({ id: 'c1', role: 'customer' }, 't1')).rejects.toMatchObject({ code: 'forbidden' })
  })

  it('usa o nome do cliente', async () => {
    const maria = { id: 'c1', name: 'Maria' } as User
    const service = new SuggestionService(tickets, users(maria), ai)
    expect(await service.suggestReply({ id: 'a1', role: 'agent' }, 't1')).toEqual({ suggestion: 'resposta para Maria: Erro no login' })
  })

  it('cai para "cliente" se o autor não existe mais', async () => {
    const service = new SuggestionService(tickets, users(null), ai)
    const result = await service.suggestReply({ id: 'a1', role: 'admin' }, 't1')
    expect(result.suggestion).toContain('cliente')
  })
})
