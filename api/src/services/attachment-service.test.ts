import os from 'node:os'
import { describe, expect, it } from 'vitest'
import { AttachmentService, UploadedFile } from './attachment-service'
import { TicketService } from './ticket-service'
import { AppError } from '../domain/errors'
import { Attachment, Ticket } from '../domain/ticket'
import { CurrentUser } from '../domain/user'

const ticket = { id: 't1', customerId: 'c1' } as Ticket

const fakeTickets = {
  getById: async (user: CurrentUser, id: string) => {
    if (id !== ticket.id || (user.role === 'customer' && user.id !== ticket.customerId)) {
      throw new AppError('not_found', 'Chamado não encontrado')
    }
    return ticket
  },
} as unknown as TicketService

const fakeAttachments = {
  create: async (data: Omit<Attachment, 'id' | 'createdAt'>) => ({ id: 'att1', createdAt: new Date(), ...data }),
  findById: async () => null,
}

const owner: CurrentUser = { id: 'c1', role: 'customer' }
const file = (extra: Partial<UploadedFile>): UploadedFile => ({
  originalName: 'a.txt',
  mimeType: 'text/plain',
  size: 10,
  buffer: Buffer.from(''),
  ...extra,
})

describe('AttachmentService', () => {
  const service = new AttachmentService(fakeAttachments, fakeTickets, os.tmpdir())

  it('exige arquivo', async () => {
    await expect(service.upload(owner, 't1', undefined)).rejects.toMatchObject({ code: 'validation_error' })
  })

  it('recusa arquivo maior que 5 MB', async () => {
    await expect(service.upload(owner, 't1', file({ size: 5 * 1024 * 1024 + 1 }))).rejects.toMatchObject({
      code: 'file_too_large',
    })
  })

  it('recusa tipo não suportado', async () => {
    await expect(service.upload(owner, 't1', file({ mimeType: 'image/gif', originalName: 'a.gif' }))).rejects.toMatchObject({
      code: 'unsupported_type',
    })
  })

  it('não deixa outro cliente enviar', async () => {
    await expect(service.upload({ id: 'c2', role: 'customer' }, 't1', undefined)).rejects.toMatchObject({ code: 'not_found' })
  })
})
