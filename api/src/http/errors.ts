import { NextFunction, Request, Response } from 'express'
import { AppError } from '../domain/errors'

// Tradução do código de erro de domínio para status HTTP (ver docs/adr/0006).
const STATUS_BY_CODE: Record<string, number> = {
  bad_request: 400,
  unauthorized: 401,
  invalid_credentials: 401,
  forbidden: 403,
  not_found: 404,
  email_taken: 409,
  invalid_transition: 409,
  file_too_large: 413,
  unsupported_type: 415,
  validation_error: 422,
}

export function asyncHandler(fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>) {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req, res, next).catch(next)
  }
}

export function notFoundHandler(_req: Request, res: Response) {
  res.status(404).json({ error: 'not_found', message: 'Rota não encontrada' })
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError && err.code in STATUS_BY_CODE) {
    return res.status(STATUS_BY_CODE[err.code]).json({ error: err.code, message: err.message })
  }
  const info = err as { name?: string; type?: string; message?: string }
  if (info?.name === 'MulterError') {
    return res.status(422).json({ error: 'validation_error', message: info.message })
  }
  if (info?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'bad_request', message: 'JSON inválido' })
  }
  console.log('erro inesperado', err)
  res.status(500).json({ error: 'internal_error', message: 'Erro interno' })
}
