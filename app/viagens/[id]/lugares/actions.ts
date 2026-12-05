'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import type { ActionState } from '@/lib/action-state'
import { requireUser } from '@/lib/auth'
import { friendlyError } from '@/lib/errors'
import { downloadImage } from '@/lib/link-preview'
import { isVote, parsePlaceDetails, parsePlaceForm } from '@/lib/places'
import { createClient } from '@/lib/supabase/server'
import { isUuid } from '@/lib/validation'

// As regras (quem pode editar, foto na pasta da viagem, limite de lugares) ficam no banco.

const BUCKET = 'lugares'

function placesPath(tripId: string) {
  return `/viagens/${tripId}/lugares`
}

function formValues(formData: FormData): Record<string, string> {
  const get = (key: string) => {
    const value = formData.get(key)
    return typeof value === 'string' ? value : ''
  }
  return { name: get('name'), category: get('category'), note: get('note') }
}

function placeError(error: { message?: string; code?: string }): string {
  return error.message === 'forbidden'
    ? 'Só quem sugeriu o lugar ou quem organiza a viagem pode mudar ele.'
    : friendlyError(error)
}

export async function addPlace(tripId: string, _state: ActionState, formData: FormData): Promise<ActionState> {
  if (!isUuid(tripId)) return { error: 'Viagem não encontrada.' }
  await requireUser(`${placesPath(tripId)}/novo`)

  const values = formValues(formData)
  const parsed = parsePlaceForm(formData)
  if (!parsed.ok) return { error: parsed.error, values }
  const input = parsed.value
  const supabase = await createClient()

  // A foto do link costuma expirar (Instagram, TikTok): guardamos uma cópia.
  let photoPath: string | null = null
  if (input.imageUrl) {
    const image = await downloadImage(input.imageUrl).catch(() => null)
    if (image) {
      const path = `${tripId}/${crypto.randomUUID()}.${image.ext}`
      const { error } = await supabase.storage
        .from(BUCKET)
        .upload(path, image.bytes, { contentType: image.mime, cacheControl: '31536000', upsert: false })
      if (!error) photoPath = path
    }
  }

  const { error } = await supabase.rpc('add_place', {
    p_trip_id: tripId,
    p_name: input.name,
    p_category: input.category,
    p_note: input.note,
    p_url: input.url,
    p_source: input.source,
    p_site_name: input.siteName,
    p_photo_path: photoPath,
    p_lat: input.lat,
    p_lng: input.lng,
  })
  if (error) {
    if (photoPath) await supabase.storage.from(BUCKET).remove([photoPath])
    return { error: placeError(error), values }
  }

  revalidatePath(placesPath(tripId))
  redirect(`${placesPath(tripId)}?ordem=recentes`)
}

export async function updatePlace(
  tripId: string,
  placeId: string,
  _state: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!isUuid(tripId) || !isUuid(placeId)) return { error: 'Lugar não encontrado.' }
  await requireUser(`${placesPath(tripId)}/${placeId}`)

  const values = formValues(formData)
  const parsed = parsePlaceDetails(formData)
  if (!parsed.ok) return { error: parsed.error, values }

  const supabase = await createClient()
  const { error } = await supabase.rpc('update_place', {
    p_place_id: placeId,
    p_name: parsed.value.name,
    p_category: parsed.value.category,
    p_note: parsed.value.note,
  })
  if (error) return { error: placeError(error), values }

  revalidatePath(placesPath(tripId))
  redirect(placesPath(tripId))
}

export async function deletePlace(
  tripId: string,
  placeId: string,
  _state: ActionState,
  _formData: FormData,
): Promise<ActionState> {
  if (!isUuid(tripId) || !isUuid(placeId)) return { error: 'Lugar não encontrado.' }
  await requireUser(`${placesPath(tripId)}/${placeId}`)

  const supabase = await createClient()
  const { data, error } = await supabase.rpc('delete_place', { p_place_id: placeId })
  if (error) return { error: placeError(error) }
  if (typeof data === 'string' && data) await supabase.storage.from(BUCKET).remove([data])

  revalidatePath(placesPath(tripId))
  redirect(placesPath(tripId))
}

export async function votePlace(tripId: string, formData: FormData): Promise<void> {
  const placeId = formData.get('place_id')
  const vote = formData.get('vote')
  if (!isUuid(tripId) || !isUuid(placeId) || (vote !== '' && !isVote(vote))) return
  await requireUser(placesPath(tripId))

  const supabase = await createClient()
  await supabase.rpc('vote_place', { p_place_id: placeId, p_vote: vote || null })
  revalidatePath(placesPath(tripId))
}
