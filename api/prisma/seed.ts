import { PrismaClient, Role } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

// Seed idempotente (docs/adr/0010): usuários por e-mail (já único) e chamados/respostas por ID fixo.
// `update: {}` não sobrescreve nada que o uso do sistema já tenha mudado. Pode rodar quantas vezes for preciso.
const ids = {
  chamadoBoleto: '00000000-0000-4000-8000-000000000101',
  chamadoPerfil: '00000000-0000-4000-8000-000000000102',
  chamadoSenha: '00000000-0000-4000-8000-000000000103',
  respostaPerfil: '00000000-0000-4000-8000-000000000201',
  respostaSenhaAgente: '00000000-0000-4000-8000-000000000202',
  respostaSenhaCliente: '00000000-0000-4000-8000-000000000203',
}

async function usuario(name: string, email: string, password: string, role: Role) {
  return prisma.user.upsert({
    where: { email },
    update: {},
    create: { name, email, passwordHash: await bcrypt.hash(password, 10), role },
  })
}

async function main() {
  const admin = await usuario('Admin', 'admin@balcao.dev', 'Admin@123', 'admin')
  const agent = await usuario('Ana Atendente', 'agente@balcao.dev', 'Agente@123', 'agent')
  const customer = await usuario('Carlos Cliente', 'cliente@balcao.dev', 'Cliente@123', 'customer')

  await prisma.ticket.upsert({
    where: { id: ids.chamadoBoleto },
    update: {},
    create: {
      id: ids.chamadoBoleto,
      title: 'Não consigo emitir a segunda via do boleto',
      description: 'Quando clico em segunda via aparece uma tela em branco. Preciso pagar até sexta.',
      customerId: customer.id,
    },
  })

  await prisma.ticket.upsert({
    where: { id: ids.chamadoPerfil },
    update: {},
    create: {
      id: ids.chamadoPerfil,
      title: 'Erro ao salvar o perfil',
      description: 'Ao alterar o telefone no perfil aparece a mensagem "erro inesperado".',
      status: 'in_progress',
      category: 'technical',
      priority: 'medium',
      triageStatus: 'done',
      customerId: customer.id,
      assigneeId: agent.id,
      replies: {
        create: [{ id: ids.respostaPerfil, authorId: agent.id, body: 'Oi, Carlos! Já estamos olhando o problema.' }],
      },
    },
  })

  await prisma.ticket.upsert({
    where: { id: ids.chamadoSenha },
    update: {},
    create: {
      id: ids.chamadoSenha,
      title: 'Dúvida sobre troca de senha',
      description: 'Qual o tamanho mínimo de senha que o sistema aceita?',
      status: 'resolved',
      category: 'account',
      priority: 'low',
      triageStatus: 'done',
      customerId: customer.id,
      assigneeId: agent.id,
      replies: {
        create: [
          { id: ids.respostaSenhaAgente, authorId: agent.id, body: 'A senha precisa ter pelo menos 8 caracteres.' },
          { id: ids.respostaSenhaCliente, authorId: customer.id, body: 'Obrigado!' },
        ],
      },
    },
  })

  console.log(`seed ok: ${admin.email}, ${agent.email}, ${customer.email}`)
}

main()
  .catch((err) => {
    console.error(err)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
