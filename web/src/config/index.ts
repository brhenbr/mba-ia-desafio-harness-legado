// Único lugar do front que lê import.meta.env (gate G5). O endereço da API também vive só aqui (gate G12).
// A subida por scripts/up.sh define VITE_API_URL para a API da própria cópia; o padrão é o do Balcão original.
export const API_URL: string = import.meta.env.VITE_API_URL || 'http://localhost:4000'
