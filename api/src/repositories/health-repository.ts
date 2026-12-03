import { prisma } from './prisma'

export interface HealthRepository {
  /** Lança se o banco não responde. */
  ping(): Promise<void>
}

class PrismaHealthRepository implements HealthRepository {
  async ping() {
    await prisma.$queryRaw`SELECT 1`
  }
}

export const healthRepository: HealthRepository = new PrismaHealthRepository()
