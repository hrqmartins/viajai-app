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

/** Pessoa como aparece nos avatares e listas. */
export type Person = {
  id: string
  name: string
  avatarUrl?: string | null
}
