import { Router } from 'express'
import { AuthService, loginSchema, registerSchema } from '../../services/auth-service'
import { AppError } from '../../domain/errors'
import { asyncHandler } from '../errors'
import { Auth, currentUser } from '../middlewares/auth'

export function authRoutes(authService: AuthService, auth: Auth) {
  const router = Router()

  router.post(
    '/register',
    asyncHandler(async (req, res) => {
      const parsed = registerSchema.safeParse(req.body)
      if (!parsed.success) {
        throw new AppError('validation_error', parsed.error.issues[0].message)
      }
      res.status(201).json(await authService.register(parsed.data))
    }),
  )

  router.post(
    '/login',
    asyncHandler(async (req, res) => {
      const parsed = loginSchema.safeParse(req.body)
      if (!parsed.success) {
        throw new AppError('validation_error', parsed.error.issues[0].message)
      }
      const user = await authService.login(parsed.data)
      res.json({ token: auth.signToken(user), user })
    }),
  )

  router.get(
    '/me',
    auth.requireAuth,
    asyncHandler(async (_req, res) => {
      res.json(await authService.getProfile(currentUser(res).id))
    }),
  )

  return router
}
