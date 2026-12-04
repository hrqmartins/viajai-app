'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import type { ActionState } from '@/lib/action-state'
import { requireUser } from '@/lib/auth'
import { friendlyError } from '@/lib/errors'
import { parseExpenseForm, parseSettlementForm } from '@/lib/expenses'
import { createClient } from '@/lib/supabase/server'
import { todayISO } from '@/lib/trips'
import { isUuid } from '@/lib/validation'

// As regras (quem pode, quem está na viagem, partes que somam o total) ficam no banco.
// Aqui só validamos o formato e traduzimos os erros.

function expensesPath(tripId: string) {
  return `/viagens/${tripId}/gastos`
}

type DbError = { message?: string; code?: string }

function expenseError(error: DbError): string {
  return error.message === 'forbidden'
    ? 'Só quem lançou, quem pagou ou quem organiza pode mudar esse gasto.'
    : friendlyError(error)
}

function settlementError(error: DbError): string {
  return error.message === 'forbidden'
    ? 'Só quem pagou, quem recebeu ou quem organiza pode mexer nesse acerto.'
    : friendlyError(error)
}

export async function saveExpense(
  tripId: string,
  expenseId: string | null,
  _state: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!isUuid(tripId) || (expenseId !== null && !isUuid(expenseId))) return { error: 'Gasto não encontrado.' }
  await requireUser(`${expensesPath(tripId)}/${expenseId ?? 'novo'}`)

  const parsed = parseExpenseForm(formData)
  if (!parsed.ok) return { error: parsed.error }

  const input = parsed.value
  const supabase = await createClient()
  const { error } = await supabase.rpc('save_expense', {
    p_trip_id: tripId,
    p_expense_id: expenseId,
    p_description: input.description,
    p_amount_cents: input.amountCents,
    p_paid_by: input.paidBy,
    p_spent_on: input.spentOn,
    p_category: input.category,
    p_user_ids: input.userIds,
    p_share_cents: input.shareCents,
  })
  if (error) return { error: expenseError(error) }

  revalidatePath(expensesPath(tripId))
  redirect(expensesPath(tripId))
}

export async function deleteExpense(
  tripId: string,
  expenseId: string,
  _state: ActionState,
  _formData: FormData,
): Promise<ActionState> {
  if (!isUuid(tripId) || !isUuid(expenseId)) return { error: 'Gasto não encontrado.' }
  await requireUser(`${expensesPath(tripId)}/${expenseId}`)

  const supabase = await createClient()
  const { error } = await supabase.rpc('delete_expense', { p_expense_id: expenseId })
  if (error) return { error: expenseError(error) }

  revalidatePath(expensesPath(tripId))
  redirect(expensesPath(tripId))
}

export async function addSettlement(tripId: string, _state: ActionState, formData: FormData): Promise<ActionState> {
  if (!isUuid(tripId)) return { error: 'Viagem não encontrada.' }
  await requireUser(expensesPath(tripId))

  const parsed = parseSettlementForm(formData)
  if (!parsed.ok) return { error: parsed.error }

  const supabase = await createClient()
  const { error } = await supabase.rpc('add_settlement', {
    p_trip_id: tripId,
    p_from: parsed.value.from,
    p_to: parsed.value.to,
    p_amount_cents: parsed.value.amountCents,
    p_paid_on: todayISO(),
  })
  if (error) return { error: settlementError(error) }

  revalidatePath(expensesPath(tripId))
  return null
}

export async function deleteSettlement(tripId: string, _state: ActionState, formData: FormData): Promise<ActionState> {
  const settlementId = formData.get('settlement_id')
  if (!isUuid(tripId) || !isUuid(settlementId)) return { error: 'Acerto não encontrado.' }
  await requireUser(expensesPath(tripId))

  const supabase = await createClient()
  const { error } = await supabase.rpc('delete_settlement', { p_settlement_id: settlementId })
  if (error) return { error: settlementError(error) }

  revalidatePath(expensesPath(tripId))
  return null
}
