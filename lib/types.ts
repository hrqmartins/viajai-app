export type Role = 'organizador' | 'participante'

export type ProfileRow = {
  id: string
  display_name: string
  avatar_url: string | null
  pix_key?: string | null
}

export type MemberRow = {
  user_id: string
  role: Role
  joined_at?: string
  profiles: ProfileRow | null
}

export type TripRow = {
  id: string
  name: string
  destination: string
  code: string | null
  start_date: string | null
  end_date: string | null
  cover_style: number
  created_at: string
  trip_members: MemberRow[]
}

export type InviteRow = {
  token: string
  expires_at: string
}

export type InvitePreview = {
  status: 'valido' | 'expirado' | 'revogado'
  trip_id: string | null
  trip_name: string | null
  destination: string | null
  code: string | null
  start_date: string | null
  end_date: string | null
  cover_style: number | null
  member_count: number | null
  organizer_name: string | null
  is_member: boolean
}

export type ExpenseShareRow = {
  user_id: string
  share_cents: number
}

export type ExpenseRow = {
  id: string
  trip_id: string
  description: string
  amount_cents: number
  paid_by: string
  spent_on: string
  category: string
  split_mode: 'igual' | 'valores'
  created_by: string | null
  created_at: string
  expense_shares: ExpenseShareRow[]
}

export type SettlementRow = {
  id: string
  from_user: string
  to_user: string
  amount_cents: number
  paid_on: string
  created_by: string | null
  created_at: string
}

export type PlaceVoteRow = {
  user_id: string
  vote: string
}

export type PlaceRow = {
  id: string
  trip_id: string
  name: string
  category: string
  note: string | null
  url: string | null
  source: string
  site_name: string | null
  photo_path: string | null
  lat: number | null
  lng: number | null
  created_by: string | null
  created_at: string
  place_votes: PlaceVoteRow[]
}

/** Lugar com o dia e o horário do roteiro. */
export type ItineraryPlaceRow = PlaceRow & {
  day: string | null
  start_time: string | null
  scheduled_at: string | null
}

/** Pessoa como aparece nos avatares e listas. */
export type Person = {
  id: string
  name: string
  avatarUrl?: string | null
}

export type BookingRow = {
  id: string
  trip_id: string
  kind: string
  title: string
  code: string | null
  starts_on: string | null
  starts_at: string | null
  ends_on: string | null
  ends_at: string | null
  location: string | null
  url: string | null
  notes: string | null
  file_path: string | null
  file_name: string | null
  created_by: string | null
  created_at: string
}

export type ChecklistItemRow = {
  id: string
  trip_id: string
  owner_id: string | null
  body: string
  assignee_id: string | null
  done: boolean
  created_by: string | null
  created_at: string
}
