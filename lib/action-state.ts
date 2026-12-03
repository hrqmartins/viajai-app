// Tipos compartilhados entre Server Actions e formulários.
// (Arquivos com 'use server' só podem exportar funções assíncronas.)

export type ActionState = {
  error?: string
  ok?: string
  values?: Record<string, string>
} | null

export type LoginState = {
  step: 'email' | 'code'
  email?: string
  error?: string
} | null
