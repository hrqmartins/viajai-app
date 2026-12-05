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
  pending_balance: 'Essa pessoa ainda tem contas a acertar nos Gastos. Acertem tudo antes de remover.',
  pending_balance_self: 'Você ainda tem contas a acertar nos Gastos. Acerte tudo antes de sair.',
  expense_not_found: 'Esse gasto não existe mais. Talvez alguém tenha apagado.',
  expense_locked: 'Esse gasto envolve quem saiu da viagem e não pode mais ser alterado.',
  settlement_not_found: 'Esse acerto não existe mais.',
  settlement_locked: 'Esse acerto envolve quem saiu da viagem e não pode ser desfeito.',
  invalid_participant: 'Só dá para incluir quem está na viagem. Atualize a página e tente de novo.',
  empty_split: 'Escolha com quem dividir.',
  shares_mismatch: 'A soma das partes precisa dar o total do gasto.',
  invalid_amount: 'O valor precisa ser maior que zero e de até R$ 1.000.000,00.',
  invalid_settlement: 'Não deu para registrar esse acerto. Atualize a página e tente de novo.',
  place_not_found: 'Esse lugar não existe mais. Talvez alguém tenha apagado.',
  invalid_vote: 'Esse voto não existe. Escolha Bora, Talvez ou Não.',
  invalid_photo: 'Não deu para guardar a foto desse lugar. Tente de novo.',
  too_many_places: 'Essa viagem já tem 300 lugares, o limite do Viajaí. Apague alguns para sugerir mais.',
  trip_without_dates: 'Defina as datas da viagem para montar o roteiro.',
  day_outside_trip: 'Esse dia está fora das datas da viagem. Atualize a página e escolha outro.',
  booking_not_found: 'Essa reserva não existe mais. Talvez alguém tenha apagado.',
  too_many_bookings: 'Essa viagem já tem 200 reservas, o limite do Viajaí.',
  invalid_assignee: 'Só dá para passar o item para quem está na viagem.',
  item_not_found: 'Esse item não existe mais. Talvez alguém tenha apagado.',
  too_many_items: 'Essa lista já tem 300 itens, o limite do Viajaí.',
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
  if (error.code === '23514' || error.code === '23502') {
    return 'Algum campo ficou fora do formato. Confira e tente de novo.'
  }
  return fallback
}
