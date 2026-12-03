'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import type { ActionState } from '@/lib/action-state'
import { requireUser } from '@/lib/auth'
import { friendlyError } from '@/lib/errors'
import { createClient } from '@/lib/supabase/server'
import { isUuid, parseTripForm, tripFormValues } from '@/lib/validation'

export async function createTrip(_state: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser('/viagens/nova')
  const values = tripFormValues(formData)
  const parsed = parseTripForm(formData)
  if (!parsed.ok) return { error: parsed.error, values }

  const trip = parsed.value
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('create_trip', {
    p_name: trip.name,
    p_destination: trip.destination,
    p_start_date: trip.startDate,
    p_end_date: trip.endDate,
    p_cover_style: trip.coverStyle,
    p_code: trip.code,
  })
  if (error || typeof data !== 'string') return { error: friendlyError(error), values }

  revalidatePath('/viagens')
  redirect(`/viagens/${data}/pessoas?nova=1`)
}

export async function updateTrip(
  tripId: string,
  _state: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!isUuid(tripId)) return { error: 'Viagem não encontrada.' }
  await requireUser(`/viagens/${tripId}/editar`)
  const values = tripFormValues(formData)
  const parsed = parseTripForm(formData)
  if (!parsed.ok) return { error: parsed.error, values }

  const trip = parsed.value
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('trips')
    .update({
      name: trip.name,
      destination: trip.destination,
      start_date: trip.startDate,
      end_date: trip.endDate,
      cover_style: trip.coverStyle,
      code: trip.code,
    })
    .eq('id', tripId)
    .select('id')
  if (error) return { error: friendlyError(error), values }
  if (!data || data.length === 0) return { error: friendlyError({ code: '42501' }), values }

  revalidatePath('/viagens')
  revalidatePath(`/viagens/${tripId}`, 'layout')
  redirect(`/viagens/${tripId}`)
}

export async function deleteTrip(
  tripId: string,
  _state: ActionState,
  _formData: FormData,
): Promise<ActionState> {
  if (!isUuid(tripId)) return { error: 'Viagem não encontrada.' }
  await requireUser(`/viagens/${tripId}/editar`)

  const supabase = await createClient()
  const { data, error } = await supabase.from('trips').delete().eq('id', tripId).select('id')
  if (error) return { error: friendlyError(error) }
  if (!data || data.length === 0) return { error: friendlyError({ code: '42501' }) }

  revalidatePath('/viagens')
  redirect('/viagens')
}
