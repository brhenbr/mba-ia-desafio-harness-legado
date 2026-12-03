import { describe, expect, it, vi } from 'vitest'
import { Request, Response } from 'express'
import { AppError } from '../domain/errors'
import { errorHandler } from './errors'

function responder(erro: unknown) {
  const res = { status: vi.fn().mockReturnThis(), json: vi.fn().mockReturnThis() }
  errorHandler(erro, {} as Request, res as unknown as Response, () => undefined)
  return { status: res.status.mock.calls[0][0], body: res.json.mock.calls[0][0] }
}

describe('errorHandler', () => {
  // Contrato HTTP herdado do legado: código de erro -> status.
  it.each([
    ['bad_request', 400],
    ['unauthorized', 401],
    ['invalid_credentials', 401],
    ['forbidden', 403],
    ['not_found', 404],
    ['email_taken', 409],
    ['invalid_transition', 409],
    ['file_too_large', 413],
    ['unsupported_type', 415],
    ['validation_error', 422],
  ])('traduz %s para %i', (code, status) => {
    expect(responder(new AppError(code, 'mensagem'))).toEqual({ status, body: { error: code, message: 'mensagem' } })
  })

  it('traduz erro do multer para 422', () => {
    const erro = Object.assign(new Error('File too large'), { name: 'MulterError' })
    expect(responder(erro)).toEqual({ status: 422, body: { error: 'validation_error', message: 'File too large' } })
  })

  it('traduz JSON inválido para 400', () => {
    expect(responder({ type: 'entity.parse.failed' })).toEqual({
      status: 400,
      body: { error: 'bad_request', message: 'JSON inválido' },
    })
  })

  it('responde 500 para erro inesperado e para código desconhecido', () => {
    vi.spyOn(console, 'log').mockImplementation(() => undefined)
    expect(responder(new Error('boom')).status).toBe(500)
    expect(responder(new AppError('codigo_novo', 'x')).body).toEqual({ error: 'internal_error', message: 'Erro interno' })
  })
})
