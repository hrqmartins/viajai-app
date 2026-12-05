'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import type { ActionState } from '@/lib/action-state'
import { requireUser } from '@/lib/auth'
import { parseBookingForm } from '@/lib/bookings'
import { friendlyError } from '@/lib/errors'
import { createClient } from '@/lib/supabase/server'
import { isUuid } from '@/lib/validation'

// Reservas e listas. As regras (quem vê, quem muda) ficam no banco.

function bookingsPath(tripId: string) {
  return `/viagens/${tripId}/reservas`
}

const FIELDS = [
  'kind',
  'title',
  'code',
  'starts_on',
  'starts_at',
  'ends_on',
  'ends_at',
  'location',
  'url',
  'notes',
  'file_path',
  'file_name',
]
const BUCKET = 'reservas'

function formValues(formData: FormData): Record<string, string> {
  return Object.fromEntries(
    FIELDS.map((key) => {
      const value = formData.get(key)
      return [key, typeof value === 'string' ? value : '']
    }),
  )
}

function bookingError(error: { message?: string; code?: string }): string {
  return error.message === 'forbidden'
    ? 'Só quem lançou a reserva ou quem organiza a viagem pode mudar ela.'
    : friendlyError(error)
}

export async function saveBooking(
  tripId: string,
  bookingId: string | null,
  _state: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!isUuid(tripId) || (bookingId !== null && !isUuid(bookingId))) return { error: 'Reserva não encontrada.' }
  await requireUser(bookingId ? `${bookingsPath(tripId)}/${bookingId}` : `${bookingsPath(tripId)}/nova`)

  const values = formValues(formData)
  const parsed = parseBookingForm(formData)
  if (!parsed.ok) return { error: parsed.error, values }
  const input = parsed.value
  if (input.filePath && !input.filePath.startsWith(`${tripId}/`)) {
    return { error: 'Não deu para anexar esse arquivo. Envie de novo.', values }
  }

  const supabase = await createClient()
  // Arquivo que a reserva tinha antes: sai do Storage se for trocado ou tirado.
  let previousFile: string | null = null
  let previousName = ''
  if (bookingId) {
    const { data } = await supabase.from('bookings').select('file_path, file_name').eq('id', bookingId).maybeSingle()
    const row = data as { file_path: string | null; file_name: string | null } | null
    previousFile = row?.file_path ?? null
    previousName = row?.file_name ?? ''
  }

  const { error } = await supabase.rpc('save_booking', {
    p_trip_id: tripId,
    p_booking_id: bookingId,
    p_kind: input.kind,
    p_title: input.title,
    p_code: input.code,
    p_starts_on: input.startsOn,
    p_starts_at: input.startsAt,
    p_ends_on: input.endsOn,
    p_ends_at: input.endsAt,
    p_location: input.location,
    p_url: input.url,
    p_notes: input.notes,
    p_file_path: input.filePath,
    p_file_name: input.fileName,
  })
  if (error) {
    // O arquivo novo sai do Storage e o formulário volta com o que a reserva já tinha.
    if (input.filePath && input.filePath !== previousFile) {
      await supabase.storage.from(BUCKET).remove([input.filePath])
      return { error: bookingError(error), values: { ...values, file_path: previousFile ?? '', file_name: previousName } }
    }
    return { error: bookingError(error), values }
  }
  if (previousFile && previousFile !== input.filePath) await supabase.storage.from(BUCKET).remove([previousFile])

  revalidatePath(bookingsPath(tripId))
  redirect(bookingsPath(tripId))
}

export async function deleteBooking(
  tripId: string,
  bookingId: string,
  _state: ActionState,
  _formData: FormData,
): Promise<ActionState> {
  if (!isUuid(tripId) || !isUuid(bookingId)) return { error: 'Reserva não encontrada.' }
  await requireUser(`${bookingsPath(tripId)}/${bookingId}`)

  const supabase = await createClient()
  const { data, error } = await supabase.rpc('delete_booking', { p_booking_id: bookingId })
  if (error) return { error: bookingError(error) }
  if (typeof data === 'string' && data) await supabase.storage.from(BUCKET).remove([data])

  revalidatePath(bookingsPath(tripId))
  redirect(bookingsPath(tripId))
}

// Listas: formulários simples; um erro volta na própria página (?erro=).

async function listAction(
  tripId: string,
  run: (supabase: Awaited<ReturnType<typeof createClient>>) => PromiseLike<{ error: { message?: string } | null }>,
): Promise<void> {
  if (!isUuid(tripId)) return
  const path = bookingsPath(tripId)
  await requireUser(path)
  const supabase = await createClient()
  const { error } = await run(supabase)
  revalidatePath(path)
  if (error) {
    const known = ['item_not_found', 'invalid_assignee', 'too_many_items', 'forbidden']
    redirect(`${path}?erro=${known.includes(error.message ?? '') ? error.message : 'falhou'}#listas`)
  }
}

function text(formData: FormData, key: string): string {
  const value = formData.get(key)
  return typeof value === 'string' ? value.trim() : ''
}

export async function addChecklistItem(tripId: string, personal: boolean, formData: FormData): Promise<void> {
  const body = text(formData, 'body').replace(/\s+/g, ' ')
  const assignee = text(formData, 'assignee')
  if (!body || body.length > 140 || (assignee && !isUuid(assignee))) {
    if (isUuid(tripId)) redirect(`${bookingsPath(tripId)}?erro=item#listas`)
    return
  }
  await listAction(tripId, (supabase) =>
    supabase.rpc('add_checklist_item', {
      p_trip_id: tripId,
      p_body: body,
      p_personal: personal,
      p_assignee: personal || !assignee ? null : assignee,
    }),
  )
}

export async function setChecklistDone(tripId: string, formData: FormData): Promise<void> {
  const itemId = text(formData, 'item_id')
  if (!isUuid(itemId)) return
  await listAction(tripId, (supabase) =>
    supabase.rpc('set_checklist_done', { p_item_id: itemId, p_done: text(formData, 'done') === '1' }),
  )
}

export async function claimChecklistItem(tripId: string, formData: FormData): Promise<void> {
  const itemId = text(formData, 'item_id')
  if (!isUuid(itemId)) return
  await listAction(tripId, (supabase) =>
    supabase.rpc('claim_checklist_item', { p_item_id: itemId, p_claim: text(formData, 'claim') === '1' }),
  )
}

export async function deleteChecklistItem(tripId: string, formData: FormData): Promise<void> {
  const itemId = text(formData, 'item_id')
  if (!isUuid(itemId)) return
  await listAction(tripId, (supabase) => supabase.rpc('delete_checklist_item', { p_item_id: itemId }))
}
