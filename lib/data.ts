import { cache } from 'react'
import { createClient } from './supabase/server'
import type {
  BookingRow,
  ChecklistItemRow,
  ExpenseRow,
  InvitePreview,
  InviteRow,
  ItineraryPlaceRow,
  PlaceRow,
  ProfileRow,
  SettlementRow,
  TripRow,
} from './types'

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

const EXPENSE_FIELDS =
  'id, trip_id, description, amount_cents, paid_by, spent_on, category, split_mode, created_by, created_at, expense_shares(user_id, share_cents)'

/** Gastos da viagem, do mais recente para o mais antigo, com a parte de cada pessoa. */
export async function listExpenses(tripId: string): Promise<ExpenseRow[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('expenses')
    .select(EXPENSE_FIELDS)
    .eq('trip_id', tripId)
    .order('spent_on', { ascending: false })
    .order('created_at', { ascending: false })
  if (error) throw new Error(`Não foi possível carregar os gastos: ${error.message}`)
  return (data ?? []) as unknown as ExpenseRow[]
}

export async function getExpense(expenseId: string): Promise<ExpenseRow | null> {
  const supabase = await createClient()
  const { data, error } = await supabase.from('expenses').select(EXPENSE_FIELDS).eq('id', expenseId).maybeSingle()
  if (error) throw new Error(`Não foi possível carregar o gasto: ${error.message}`)
  return (data as unknown as ExpenseRow | null) ?? null
}

export async function listSettlements(tripId: string): Promise<SettlementRow[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('settlements')
    .select('id, from_user, to_user, amount_cents, paid_on, created_by, created_at')
    .eq('trip_id', tripId)
    .order('paid_on', { ascending: false })
    .order('created_at', { ascending: false })
  if (error) throw new Error(`Não foi possível carregar os acertos: ${error.message}`)
  return (data ?? []) as unknown as SettlementRow[]
}

const PLACE_FIELDS =
  'id, trip_id, name, category, note, url, source, site_name, photo_path, lat, lng, created_by, created_at, place_votes(user_id, vote)'

/** A tabela ainda não existe: o banco não recebeu a migração dos lugares. */
function missingTable(error: { code?: string }): boolean {
  return error.code === 'PGRST205' || error.code === '42P01'
}

/** Coluna que ainda não existe: o banco não recebeu a migração do roteiro. */
function missingColumn(error: { code?: string }): boolean {
  return error.code === '42703' || error.code === 'PGRST204'
}

/**
 * Lugares da viagem com os votos. A ordem final é decidida na tela.
 * Devolve `null` enquanto o banco não tiver a aba Lugares.
 */
export async function listPlaces(tripId: string): Promise<PlaceRow[] | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('places')
    .select(PLACE_FIELDS)
    .eq('trip_id', tripId)
    .order('created_at', { ascending: false })
  if (error) {
    if (missingTable(error)) return null
    throw new Error(`Não foi possível carregar os lugares: ${error.message}`)
  }
  return (data ?? []) as unknown as PlaceRow[]
}

export async function getPlace(placeId: string): Promise<PlaceRow | null> {
  const supabase = await createClient()
  const { data, error } = await supabase.from('places').select(PLACE_FIELDS).eq('id', placeId).maybeSingle()
  if (error) {
    if (missingTable(error)) return null
    throw new Error(`Não foi possível carregar o lugar: ${error.message}`)
  }
  return (data as unknown as PlaceRow | null) ?? null
}

/**
 * Lugares com dia e horário, para o roteiro.
 * Devolve `null` enquanto o banco não tiver os lugares ou o roteiro.
 */
export async function listItinerary(tripId: string): Promise<ItineraryPlaceRow[] | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('places')
    .select(`${PLACE_FIELDS}, day, start_time, scheduled_at`)
    .eq('trip_id', tripId)
  if (error) {
    if (missingTable(error) || missingColumn(error)) return null
    throw new Error(`Não foi possível carregar o roteiro: ${error.message}`)
  }
  return (data ?? []) as unknown as ItineraryPlaceRow[]
}

const BOOKING_FIELDS =
  'id, trip_id, kind, title, code, starts_on, starts_at, ends_on, ends_at, location, url, notes, file_path, file_name, created_by, created_at'

/** Reservas da viagem, ou `null` enquanto o banco não tiver a aba Reservas. */
export async function listBookings(tripId: string): Promise<BookingRow[] | null> {
  const supabase = await createClient()
  const { data, error } = await supabase.from('bookings').select(BOOKING_FIELDS).eq('trip_id', tripId)
  if (error) {
    if (missingTable(error)) return null
    throw new Error(`Não foi possível carregar as reservas: ${error.message}`)
  }
  return (data ?? []) as unknown as BookingRow[]
}

export async function getBooking(bookingId: string): Promise<BookingRow | null> {
  const supabase = await createClient()
  const { data, error } = await supabase.from('bookings').select(BOOKING_FIELDS).eq('id', bookingId).maybeSingle()
  if (error) {
    if (missingTable(error)) return null
    throw new Error(`Não foi possível carregar a reserva: ${error.message}`)
  }
  return (data as unknown as BookingRow | null) ?? null
}

/** Lista da viagem e a lista pessoal de quem está vendo (o banco esconde as outras). */
export async function listChecklist(tripId: string): Promise<ChecklistItemRow[] | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('checklist_items')
    .select('id, trip_id, owner_id, body, assignee_id, done, created_by, created_at')
    .eq('trip_id', tripId)
    .order('created_at', { ascending: true })
  if (error) {
    if (missingTable(error)) return null
    throw new Error(`Não foi possível carregar as listas: ${error.message}`)
  }
  return (data ?? []) as unknown as ChecklistItemRow[]
}
