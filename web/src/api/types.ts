// Tipos do contrato HTTP com a API. São do front de propósito: o front depende do contrato, não do código
// da API (gate G8, docs/adr/0009).
export type TicketStatus = 'open' | 'in_progress' | 'resolved'
export type TicketCategory = 'billing' | 'technical' | 'account' | 'other'
export type TicketPriority = 'low' | 'medium' | 'high' | 'urgent'
export type TriageStatus = 'pending' | 'done' | 'failed'
