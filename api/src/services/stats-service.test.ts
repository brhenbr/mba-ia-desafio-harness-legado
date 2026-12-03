import { describe, expect, it } from 'vitest'
import { StatsService } from './stats-service'

describe('StatsService', () => {
  it('zera o que não aparece e agrupa sem triagem em untriaged', async () => {
    const service = new StatsService({
      contarPorStatus: async () => [{ chave: 'open', total: 3 }],
      contarPorCategoria: async () => [
        { chave: 'billing', total: 1 },
        { chave: null, total: 2 },
      ],
      contarPorPrioridade: async () => [{ chave: null, total: 3 }],
    })
    expect(await service.summary()).toEqual({
      byStatus: { open: 3, in_progress: 0, resolved: 0 },
      byCategory: { billing: 1, technical: 0, account: 0, other: 0, untriaged: 2 },
      byPriority: { low: 0, medium: 0, high: 0, urgent: 0, untriaged: 3 },
    })
  })
})
