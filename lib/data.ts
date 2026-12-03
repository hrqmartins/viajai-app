import { cache } from 'react'
import { createClient } from './supabase/server'
import type { InvitePreview, InviteRow, ProfileRow, TripRow } from './types'

// Todas as consultas passam pelo RLS: quem não participa recebe vazio.

const TRIP_FIELDS = 'id, name, destination, code, start_date, end_date, cover_style, created_at'

export async function listTrips(): Promise<TripRow[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('trips')
    .select(`${TRIP_FIELDS}, trip_members(user_id, role, joined_at, profiles(id, display_name, avatar_url))`)
    .order('start_date', { ascending: true, nullsFirst: false })
    .order('created_at', { ascending: false })
  if (error) throw new Error(`Não foi possível carregar as viagens: ${error.message}`)
  return (data ?? []) as unknown as TripRow[]
}

/** Viagem com participantes e chaves Pix. Memorizada por requisição (layout + página). */
export const getTrip = cache(async (tripId: string): Promise<TripRow | null> => {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('trips')
    .select(
      `${TRIP_FIELDS}, trip_members(user_id, role, joined_at, profiles(id, display_name, avatar_url, pix_key))`,
    )
    .eq('id', tripId)
    .maybeSingle()
  if (error) throw new Error(`Não foi possível carregar a viagem: ${error.message}`)
  return (data as unknown as TripRow | null) ?? null
})

export const getProfile = cache(async (userId: string): Promise<ProfileRow | null> => {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('profiles')
    .select('id, display_name, avatar_url, pix_key')
    .eq('id', userId)
    .maybeSingle()
  if (error) throw new Error(`Não foi possível carregar o perfil: ${error.message}`)
  return (data as ProfileRow | null) ?? null
})

export async function getActiveInvite(tripId: string): Promise<InviteRow | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('invites')
    .select('token, expires_at')
    .eq('trip_id', tripId)
    .is('revoked_at', null)
    .gt('expires_at', new Date().toISOString())
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) throw new Error(`Não foi possível carregar o convite: ${error.message}`)
  return (data as InviteRow | null) ?? null
}

export const getInvitePreview = cache(async (token: string): Promise<InvitePreview | null> => {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('invite_preview', { p_token: token })
  if (error) throw new Error(`Não foi possível abrir o convite: ${error.message}`)
  const rows = (data ?? []) as InvitePreview[]
  return rows[0] ?? null
})
