import { formatBRL, MAX_CENTS, parseMoney, amountInputValue } from './money'
import { classifyPixKey, pixCopiaECola } from './pix'
import { daysBetween, firstName, memberToPerson, shortDate, sortMembers, weekdayDate } from './trips'
import type { ExpenseRow, MemberRow, Person, SettlementRow } from './types'
import { isIsoDate, isUuid } from './validation'

// ---------------------------------------------------------------------------
// Categorias

export const EXPENSE_CATEGORIES = [
  { id: 'hospedagem', label: 'Hospedagem' },
  { id: 'comida', label: 'Comida' },
  { id: 'transporte', label: 'Transporte' },
  { id: 'passeio', label: 'Passeios' },
  { id: 'mercado', label: 'Mercado' },
  { id: 'outro', label: 'Outros' },
] as const

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number]['id']

export function isExpenseCategory(value: unknown): value is ExpenseCategory {
  return EXPENSE_CATEGORIES.some((category) => category.id === value)
}

export function categoryLabel(value: string): string {
  return EXPENSE_CATEGORIES.find((category) => category.id === value)?.label ?? 'Outros'
}

// ---------------------------------------------------------------------------
// Formulários

type Result<T> = { ok: true; value: T } | { ok: false; error: string }

function text(formData: FormData, key: string): string {
  const value = formData.get(key)
  return typeof value === 'string' ? value.trim() : ''
}

function selectedIds(formData: FormData): string[] {
  const ids = formData.getAll('split').filter((value): value is string => isUuid(value))
  return [...new Set(ids)]
}

export type ExpenseInput = {
  description: string
  amountCents: number
  paidBy: string
  spentOn: string
  category: ExpenseCategory
  userIds: string[]
  /** null: dividir igualmente. */
  shareCents: number[] | null
}

/** O que a pessoa digitou, para devolver ao formulário quando algo dá errado. */
export function expenseFormValues(formData: FormData): Record<string, string> {
  const values: Record<string, string> = {
    description: text(formData, 'description'),
    amount: text(formData, 'amount'),
    category: text(formData, 'category'),
    paid_by: text(formData, 'paid_by'),
    spent_on: text(formData, 'spent_on'),
    split_mode: text(formData, 'split_mode'),
    split: selectedIds(formData).join(','),
  }
  for (const [key, value] of formData.entries()) {
    if (key.startsWith('share_') && typeof value === 'string') values[key] = value.trim()
  }
  return values
}

export function parseExpenseForm(formData: FormData): Result<ExpenseInput> {
  const amount = parseMoney(text(formData, 'amount'))
  if (amount === null || amount <= 0) return { ok: false, error: 'Digite quanto foi, como 120,50.' }
  if (amount > MAX_CENTS) return { ok: false, error: 'Cada gasto pode ter até R$ 1.000.000,00.' }

  const description = text(formData, 'description').replace(/\s+/g, ' ')
  if (!description) return { ok: false, error: 'Diga o que foi, como Jantar ou Pousada.' }
  if (description.length > 80) return { ok: false, error: 'A descrição pode ter até 80 caracteres.' }

  const rawCategory = text(formData, 'category')
  const category: ExpenseCategory = isExpenseCategory(rawCategory) ? rawCategory : 'outro'

  const paidBy = text(formData, 'paid_by')
  if (!isUuid(paidBy)) return { ok: false, error: 'Escolha quem pagou.' }

  const spentOn = text(formData, 'spent_on')
  if (!isIsoDate(spentOn) || spentOn < '2000-01-01' || spentOn > '2100-12-31') {
    return { ok: false, error: 'Escolha a data do gasto.' }
  }

  const ids = selectedIds(formData)
  if (ids.length === 0) return { ok: false, error: 'Escolha com quem dividir.' }

  const base = { description, amountCents: amount, paidBy, spentOn, category }
  if (text(formData, 'split_mode') !== 'valores') {
    return { ok: true, value: { ...base, userIds: ids, shareCents: null } }
  }

  const userIds: string[] = []
  const shareCents: number[] = []
  for (const id of ids) {
    const raw = text(formData, `share_${id}`)
    if (!raw) continue
    const cents = parseMoney(raw)
    if (cents === null) return { ok: false, error: 'Confira o valor de cada pessoa. Use números como 45,90.' }
    if (cents > 0) {
      userIds.push(id)
      shareCents.push(cents)
    }
  }
  if (userIds.length === 0) return { ok: false, error: 'Digite quanto fica para cada pessoa.' }

  const sum = shareCents.reduce((total, cents) => total + cents, 0)
  if (sum !== amount) {
    const diff = amount - sum
    return {
      ok: false,
      error:
        diff > 0
          ? `As partes somam ${formatBRL(sum)}. Faltam ${formatBRL(diff)} para chegar a ${formatBRL(amount)}.`
          : `As partes somam ${formatBRL(sum)}, ${formatBRL(-diff)} a mais que o total de ${formatBRL(amount)}.`,
    }
  }
  return { ok: true, value: { ...base, userIds, shareCents } }
}

export type SettlementInput = { from: string; to: string; amountCents: number }

export function parseSettlementForm(formData: FormData): Result<SettlementInput> {
  const from = text(formData, 'from')
  const to = text(formData, 'to')
  const amount = Number(text(formData, 'amount'))
  if (!isUuid(from) || !isUuid(to) || from === to || !Number.isInteger(amount) || amount < 1 || amount > MAX_CENTS) {
    return { ok: false, error: 'Não deu para registrar esse acerto. Atualize a página e tente de novo.' }
  }
  return { ok: true, value: { from, to, amountCents: amount } }
}

/** Valores para abrir um gasto já lançado no formulário. */
export function expenseFormDefaults(expense: ExpenseRow): ExpenseFormDefaults {
  const shares: Record<string, string> = {}
  for (const share of expense.expense_shares) shares[share.user_id] = amountInputValue(share.share_cents)
  return {
    description: expense.description,
    amount: amountInputValue(expense.amount_cents),
    category: isExpenseCategory(expense.category) ? expense.category : 'outro',
    paid_by: expense.paid_by,
    spent_on: expense.spent_on,
    split_mode: expense.split_mode,
    split: expense.expense_shares.map((share) => share.user_id),
    shares,
  }
}

export type ExpenseFormDefaults = {
  description: string
  amount: string
  category: ExpenseCategory
  paid_by: string
  spent_on: string
  split_mode: 'igual' | 'valores'
  split: string[]
  shares: Record<string, string>
}

// ---------------------------------------------------------------------------
// Saldos: o que pagou − a parte dela + o que já devolveu − o que já recebeu

export type Balance = {
  userId: string
  paid: number
  share: number
  sent: number
  received: number
  net: number
}

export function computeBalances(userIds: string[], expenses: ExpenseRow[], settlements: SettlementRow[]): Balance[] {
  const map = new Map<string, Balance>()
  const get = (userId: string) => {
    let balance = map.get(userId)
    if (!balance) {
      balance = { userId, paid: 0, share: 0, sent: 0, received: 0, net: 0 }
      map.set(userId, balance)
    }
    return balance
  }
  for (const id of userIds) get(id)
  for (const expense of expenses) {
    get(expense.paid_by).paid += expense.amount_cents
    for (const share of expense.expense_shares) get(share.user_id).share += share.share_cents
  }
  for (const settlement of settlements) {
    get(settlement.from_user).sent += settlement.amount_cents
    get(settlement.to_user).received += settlement.amount_cents
  }
  for (const balance of map.values()) {
    balance.net = balance.paid - balance.share + balance.sent - balance.received
  }
  return [...map.values()]
}

export type Transfer = { from: string; to: string; amount: number }

/**
 * Quem paga quem para todo mundo ficar quite, com poucos Pix: a maior dívida
 * vai para o maior crédito até zerar. Empates seguem a ordem do id, para a
 * sugestão não mudar a cada visita.
 */
export function suggestTransfers(balances: Balance[]): Transfer[] {
  const byLeft = (a: { id: string; left: number }, b: { id: string; left: number }) =>
    b.left - a.left || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  const debtors = balances.filter((b) => b.net < 0).map((b) => ({ id: b.userId, left: -b.net })).sort(byLeft)
  const creditors = balances.filter((b) => b.net > 0).map((b) => ({ id: b.userId, left: b.net })).sort(byLeft)

  const transfers: Transfer[] = []
  let i = 0
  let j = 0
  while (i < debtors.length && j < creditors.length) {
    const amount = Math.min(debtors[i].left, creditors[j].left)
    if (amount > 0) transfers.push({ from: debtors[i].id, to: creditors[j].id, amount })
    debtors[i].left -= amount
    creditors[j].left -= amount
    if (debtors[i].left === 0) i += 1
    if (creditors[j].left === 0) j += 1
  }
  return transfers
}

// ---------------------------------------------------------------------------
// Tela de gastos

export type PersonView = { person: Person; pixKey: string | null; member: boolean }

export type TransferView = Transfer & {
  /** O que quem está vendo tem a ver com esse acerto. */
  role: 'pagar' | 'receber' | null
  pix: { key: string; copiaECola: string | null } | null
}

export type ExpenseItemView = {
  id: string
  description: string
  amount: number
  category: ExpenseCategory
  paidBy: string
  /** "Ana pagou · sua parte R$ 700,00" */
  payerLine: string
  /** "Dividido entre todos", "Entre Bruno e Carla", "Valores diferentes"… */
  splitLabel: string
  shares: { userId: string; amount: number }[]
  myShare: number | null
  canEdit: boolean
  locked: boolean
}

export type ExpenseDayView = { date: string; label: string; items: ExpenseItemView[] }

export type SettlementView = {
  id: string
  from: string
  to: string
  amount: number
  dateLabel: string
  canUndo: boolean
}

export type ExpensesView = {
  tripId: string
  myId: string
  isOrganizer: boolean
  memberIds: string[]
  people: Record<string, PersonView>
  pixCount: number
  total: number
  count: number
  me: Balance
  balances: Balance[]
  maxNet: number
  transfers: TransferView[]
  days: ExpenseDayView[]
  settlements: SettlementView[]
}

function capitalizeFirst(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1)
}

export function dayLabel(date: string, today: string): string {
  const diff = daysBetween(date, today)
  if (diff === 0) return 'Hoje'
  if (diff === 1) return 'Ontem'
  const label = capitalizeFirst(weekdayDate(date))
  return date.slice(0, 4) === today.slice(0, 4) ? label : `${label} ${date.slice(0, 4)}`
}

function joinNames(names: string[]): string {
  if (names.length <= 1) return names.join('')
  return `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}`
}

export function buildExpensesView({
  tripId,
  members,
  myId,
  expenses,
  settlements,
  today,
}: {
  tripId: string
  members: MemberRow[]
  myId: string
  expenses: ExpenseRow[]
  settlements: SettlementRow[]
  today: string
}): ExpensesView {
  const sorted = sortMembers(members)
  const memberIds = sorted.map((member) => member.user_id)
  const memberSet = new Set(memberIds)
  const isOrganizer = sorted.some((member) => member.user_id === myId && member.role === 'organizador')

  const people: Record<string, PersonView> = {}
  for (const member of sorted) {
    people[member.user_id] = {
      person: memberToPerson(member),
      pixKey: member.profiles?.pix_key?.trim() || null,
      member: true,
    }
  }
  const personOf = (id: string): PersonView => {
    if (!people[id]) people[id] = { person: { id, name: 'Ex-participante' }, pixKey: null, member: false }
    return people[id]
  }
  const shortName = (id: string) => (id === myId ? 'Você' : firstName(personOf(id).person.name))
  const order = (id: string) => {
    const index = memberIds.indexOf(id)
    return index === -1 ? memberIds.length : index
  }

  const balances = computeBalances(memberIds, expenses, settlements)
  for (const balance of balances) personOf(balance.userId)
  const me = balances.find((balance) => balance.userId === myId) ?? {
    userId: myId, paid: 0, share: 0, sent: 0, received: 0, net: 0,
  }

  const transfers: TransferView[] = suggestTransfers(balances)
    .map((transfer) => {
      const receiver = personOf(transfer.to)
      const key = receiver.pixKey ? classifyPixKey(receiver.pixKey) : null
      return {
        ...transfer,
        role: transfer.from === myId ? ('pagar' as const) : transfer.to === myId ? ('receber' as const) : null,
        pix: receiver.pixKey
          ? {
              key: receiver.pixKey,
              copiaECola: key ? pixCopiaECola({ key, name: receiver.person.name, amountCents: transfer.amount }) : null,
            }
          : null,
      }
    })
    .sort((a, b) => {
      const rank = (role: TransferView['role']) => (role === 'pagar' ? 0 : role === 'receber' ? 1 : 2)
      return rank(a.role) - rank(b.role) || b.amount - a.amount
    })

  const days: ExpenseDayView[] = []
  for (const expense of expenses) {
    const involved = [expense.paid_by, ...expense.expense_shares.map((share) => share.user_id)]
    const locked = involved.some((id) => !memberSet.has(id))
    const shares = [...expense.expense_shares]
      .sort((a, b) => order(a.user_id) - order(b.user_id))
      .map((share) => ({ userId: share.user_id, amount: share.share_cents }))
    const shareIds = shares.map((share) => share.userId)

    const lower = (id: string) => (id === myId ? 'você' : shortName(id))
    let splitLabel: string
    if (expense.split_mode === 'valores') splitLabel = 'Valores diferentes'
    else if (shareIds.length === memberIds.length && shareIds.every((id) => memberSet.has(id))) splitLabel = 'Dividido entre todos'
    else if (shareIds.length === 1) splitLabel = `Só para ${lower(shareIds[0])}`
    else if (shareIds.length <= 3) splitLabel = `Entre ${joinNames(shareIds.map(lower))}`
    else splitLabel = `Entre ${shareIds.length} pessoas`

    const myShare = shares.find((share) => share.userId === myId)?.amount ?? null
    const item: ExpenseItemView = {
      id: expense.id,
      description: expense.description,
      amount: expense.amount_cents,
      category: isExpenseCategory(expense.category) ? expense.category : 'outro',
      paidBy: expense.paid_by,
      payerLine: `${shortName(expense.paid_by)} pagou · ${myShare === null ? 'você não divide' : `sua parte ${formatBRL(myShare)}`}`,
      splitLabel,
      shares,
      myShare,
      locked,
      canEdit: !locked && (expense.created_by === myId || expense.paid_by === myId || isOrganizer),
    }
    const last = days[days.length - 1]
    if (last && last.date === expense.spent_on) last.items.push(item)
    else days.push({ date: expense.spent_on, label: dayLabel(expense.spent_on, today), items: [item] })
  }

  const settlementViews: SettlementView[] = settlements.map((settlement) => {
    personOf(settlement.from_user)
    personOf(settlement.to_user)
    const bothHere = memberSet.has(settlement.from_user) && memberSet.has(settlement.to_user)
    return {
      id: settlement.id,
      from: settlement.from_user,
      to: settlement.to_user,
      amount: settlement.amount_cents,
      dateLabel: shortDate(settlement.paid_on, settlement.paid_on.slice(0, 4) !== today.slice(0, 4)),
      canUndo:
        bothHere &&
        (settlement.created_by === myId ||
          settlement.from_user === myId ||
          settlement.to_user === myId ||
          isOrganizer),
    }
  })

  const shown = balances
    .filter((balance) => memberSet.has(balance.userId))
    .sort((a, b) => b.net - a.net || order(a.userId) - order(b.userId))

  return {
    tripId,
    myId,
    isOrganizer,
    memberIds,
    people,
    pixCount: sorted.filter((member) => Boolean(member.profiles?.pix_key?.trim())).length,
    total: expenses.reduce((sum, expense) => sum + expense.amount_cents, 0),
    count: expenses.length,
    me,
    balances: shown,
    maxNet: Math.max(0, ...shown.map((balance) => Math.abs(balance.net))),
    transfers,
    days,
    settlements: settlementViews,
  }
}
