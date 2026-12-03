// Traduz os erros do banco (mensagens-chave das funções RPC) para o português.

const MESSAGES: Record<string, string> = {
  not_authenticated: 'Sua sessão expirou. Entre de novo para continuar.',
  forbidden: 'Só quem organiza a viagem pode fazer isso.',
  invite_not_found: 'Esse convite não existe. Confira se o link foi copiado inteiro.',
  invite_inactive: 'Esse convite venceu ou foi desativado. Peça o link novo para quem organiza.',
  trip_full: 'Essa viagem já tem 50 pessoas, o limite do Viajaí.',
  last_organizer:
    'A viagem precisa de pelo menos uma pessoa organizando. Torne outra pessoa organizadora antes.',
  not_member: 'Essa pessoa não está mais na viagem.',
  use_leave: 'Para sair da viagem, use o botão Sair da viagem.',
}

type DbError = { message?: string; code?: string } | null | undefined

export function friendlyError(
  error: DbError,
  fallback = 'Não deu certo agora. Tente de novo em instantes.',
): string {
  if (!error) return fallback
  const key = (error.message ?? '').trim()
  if (MESSAGES[key]) return MESSAGES[key]
  if (error.code === '42501') return MESSAGES.forbidden
  if (error.code === '28000') return MESSAGES.not_authenticated
  if (error.code === '23514') return 'Algum campo ficou fora do formato. Confira e tente de novo.'
  return fallback
}
