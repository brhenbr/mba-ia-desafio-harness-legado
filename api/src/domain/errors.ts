/**
 * Erro de regra de negócio. Carrega só o que aconteceu (`code`), nunca como responder:
 * a tradução para status HTTP é da camada http/ (ver docs/adr/0006).
 */
export class AppError extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message)
  }
}
