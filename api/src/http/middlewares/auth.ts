import { NextFunction, Request, Response } from 'express'
import jwt from 'jsonwebtoken'
import { CurrentUser, Role } from '../../domain/user'

/** Usuário autenticado desta requisição (preenchido por requireAuth). */
export function currentUser(res: Response): CurrentUser {
  return res.locals.user
}

export function createAuth(secret: string) {
  function signToken(user: { id: string; role: string }) {
    return jwt.sign({ sub: user.id, role: user.role }, secret, { expiresIn: '8h' })
  }

  function requireAuth(req: Request, res: Response, next: NextFunction) {
    const header = req.headers.authorization
    if (!header || !header.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'unauthorized', message: 'Token ausente' })
    }
    try {
      const payload = jwt.verify(header.slice(7), secret) as { sub: string; role: Role }
      res.locals.user = { id: payload.sub, role: payload.role } satisfies CurrentUser
      next()
    } catch {
      return res.status(401).json({ error: 'unauthorized', message: 'Token inválido' })
    }
  }

  function requireRole(...roles: string[]) {
    return (_req: Request, res: Response, next: NextFunction) => {
      const user: CurrentUser | undefined = res.locals.user
      if (!user || !roles.includes(user.role)) {
        return res.status(403).json({ error: 'forbidden', message: 'Sem permissão' })
      }
      next()
    }
  }

  return { signToken, requireAuth, requireRole }
}

export type Auth = ReturnType<typeof createAuth>
