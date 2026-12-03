import type { MemberRow, Person, TripRow } from './types'

// Cores do cartão da viagem, tiradas da paleta da marca. Cada texto foi
// conferido com contraste AA (4,5:1) sobre a cor de fundo.
export const COVER_STYLES = [
  { id: 0, name: 'Mar', bg: '#10A5A0', fg: '#072A31' },
  { id: 1, name: 'Pôr do sol', bg: '#FF6B45', fg: '#072A31' },
  { id: 2, name: 'Sol', bg: '#F6C445', fg: '#072A31' },
  { id: 3, name: 'Céu', bg: '#8CCBEA', fg: '#072A31' },
  { id: 4, name: 'Açaí', bg: '#4E2A5E', fg: '#FFFFFF' },
  { id: 5, name: 'Noite', bg: '#0C3B45', fg: '#FFFFFF' },
] as const

export type CoverStyle = (typeof COVER_STYLES)[number]

export function coverStyle(id: number | null | undefined): CoverStyle {
  return COVER_STYLES.find((style) => style.id === id) ?? COVER_STYLES[0]
}

// ---------------------------------------------------------------------------
// Código de 3 letras, como nos aeroportos: "Trancoso, BA" -> TRA,
// "Porto Seguro" -> PSE, "São Miguel dos Milagres" -> SMM.

const IGNORED_WORDS = new Set(['de', 'do', 'da', 'dos', 'das', 'e', 'del', 'la', 'el', 'the', 'of'])

export function destinationCode(destination: string, custom?: string | null): string {
  if (custom && /^[A-Z]{3}$/.test(custom)) return custom
  const place = destination.split(',')[0] ?? destination
  const words = place
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/[^A-Z\s-]/g, ' ')
    .split(/[\s-]+/)
    .filter((word) => word.length > 0 && !IGNORED_WORDS.has(word.toLowerCase()))

  if (words.length === 0) return 'VJA'
  if (words.length >= 3) return words[0][0] + words[1][0] + words[2][0]
  if (words.length === 2) return (words[0][0] + words[1].slice(0, 2)).padEnd(3, 'X')
  return words[0].slice(0, 3).padEnd(3, 'X')
}

// ---------------------------------------------------------------------------
// Datas: sempre strings ISO (AAAA-MM-DD), contadas em UTC para não "pular" dia.

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const WEEKDAYS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']

export function todayISO(timeZone = 'America/Sao_Paulo'): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

function toUTC(iso: string): number {
  const [year, month, day] = iso.split('-').map(Number)
  return Date.UTC(year, month - 1, day)
}

export function daysBetween(fromISO: string, toISO: string): number {
  return Math.round((toUTC(toISO) - toUTC(fromISO)) / 86_400_000)
}

export function addDays(iso: string, days: number): string {
  return new Date(toUTC(iso) + days * 86_400_000).toISOString().slice(0, 10)
}

export function shortDate(iso: string, withYear = false): string {
  const [year, month, day] = iso.split('-').map(Number)
  return `${day} ${MONTHS[month - 1]}${withYear ? ` ${year}` : ''}`
}

export function weekdayDate(iso: string): string {
  const weekday = WEEKDAYS[new Date(toUTC(iso)).getUTCDay()]
  return `${weekday}, ${shortDate(iso)}`
}

/** Ida e volta separadas, para desenhar o trecho da viagem. Nulo se não houver as duas. */
export function dateRangeParts(
  start: string | null,
  end: string | null,
  today: string,
): { from: string; to: string } | null {
  if (!start || !end || start === end) return null
  const thisYear = today.slice(0, 4)
  const startYear = start.slice(0, 4)
  const endYear = end.slice(0, 4)
  // "28 dez → 3 jan 2027": o ano só aparece quando não dá para deduzir.
  const showStartYear = startYear !== endYear && startYear !== thisYear
  const showEndYear = endYear !== thisYear || startYear !== endYear
  return { from: shortDate(start, showStartYear), to: shortDate(end, showEndYear) }
}

export function formatDateRange(start: string | null, end: string | null, today: string): string {
  const thisYear = today.slice(0, 4)
  if (!start && !end) return 'Datas a definir'
  if (start && end) {
    if (start === end) return shortDate(start, start.slice(0, 4) !== thisYear)
    const parts = dateRangeParts(start, end, today) as { from: string; to: string }
    return `${parts.from} → ${parts.to}`
  }
  if (start) return `A partir de ${shortDate(start, start.slice(0, 4) !== thisYear)}`
  return `Até ${shortDate(end as string, (end as string).slice(0, 4) !== thisYear)}`
}

export type TripPhase = 'sem-data' | 'antes' | 'durante' | 'depois'

export function tripTiming(
  start: string | null,
  end: string | null,
  today: string,
): { phase: TripPhase; label: string } {
  if (!start) return { phase: 'sem-data', label: 'Sem data marcada' }
  const last = end ?? start
  const toStart = daysBetween(today, start)
  if (toStart > 1) return { phase: 'antes', label: `Faltam ${toStart} dias` }
  if (toStart === 1) return { phase: 'antes', label: 'É amanhã' }

  const toEnd = daysBetween(today, last)
  if (toEnd >= 0) {
    const total = daysBetween(start, last) + 1
    if (total === 1) return { phase: 'durante', label: 'É hoje' }
    return { phase: 'durante', label: `Dia ${daysBetween(start, today) + 1} de ${total}` }
  }

  const ago = -toEnd
  if (ago === 1) return { phase: 'depois', label: 'Voltou ontem' }
  if (ago < 31) return { phase: 'depois', label: `Voltou há ${ago} dias` }
  const [year, month] = start.split('-').map(Number)
  return { phase: 'depois', label: `Foi em ${MONTHS[month - 1]} ${year}` }
}

/** Lista de dias da viagem (máximo de 62 para não pesar a tela). */
export function tripDays(start: string, end: string | null): string[] {
  const total = Math.min(daysBetween(start, end ?? start) + 1, 62)
  return Array.from({ length: Math.max(total, 1) }, (_, index) => addDays(start, index))
}

// ---------------------------------------------------------------------------
// Pessoas

export function displayName(name: string | null | undefined): string {
  const trimmed = (name ?? '').trim()
  return trimmed.length > 0 ? trimmed : 'Sem nome'
}

export function firstName(name: string | null | undefined): string {
  return displayName(name).split(/\s+/)[0]
}

export function sortMembers(members: MemberRow[]): MemberRow[] {
  return [...members].sort((a, b) => {
    if (a.role !== b.role) return a.role === 'organizador' ? -1 : 1
    return (a.joined_at ?? '').localeCompare(b.joined_at ?? '')
  })
}

export function memberToPerson(member: MemberRow): Person {
  return {
    id: member.user_id,
    name: displayName(member.profiles?.display_name),
    avatarUrl: member.profiles?.avatar_url ?? null,
  }
}

// ---------------------------------------------------------------------------
// Cartão da viagem

export type PassData = {
  id: string
  code: string
  name: string
  destination: string
  dateLabel: string
  dateFrom: string | null
  dateTo: string | null
  timingLabel: string
  phase: TripPhase
  cover: number
  people: Person[]
  peopleCount: number
  startDate: string | null
  endDate: string | null
}

export function toPassData(trip: TripRow, today: string): PassData {
  const timing = tripTiming(trip.start_date, trip.end_date, today)
  const members = sortMembers(trip.trip_members ?? [])
  const parts = dateRangeParts(trip.start_date, trip.end_date, today)
  return {
    id: trip.id,
    code: destinationCode(trip.destination, trip.code),
    name: trip.name,
    destination: trip.destination,
    dateLabel: formatDateRange(trip.start_date, trip.end_date, today),
    dateFrom: parts?.from ?? null,
    dateTo: parts?.to ?? null,
    timingLabel: timing.label,
    phase: timing.phase,
    cover: trip.cover_style,
    people: members.map(memberToPerson),
    peopleCount: members.length,
    startDate: trip.start_date,
    endDate: trip.end_date,
  }
}

const PHASE_ORDER: Record<TripPhase, number> = { durante: 0, antes: 1, 'sem-data': 2, depois: 3 }

/** Separa em próximas (em andamento primeiro) e passadas (mais recentes primeiro). */
export function splitTrips(passes: PassData[]): { upcoming: PassData[]; past: PassData[] } {
  const upcoming = passes
    .filter((pass) => pass.phase !== 'depois')
    .sort((a, b) => {
      if (a.phase !== b.phase) return PHASE_ORDER[a.phase] - PHASE_ORDER[b.phase]
      return (a.startDate ?? '9999').localeCompare(b.startDate ?? '9999')
    })
  const past = passes
    .filter((pass) => pass.phase === 'depois')
    .sort((a, b) => (b.endDate ?? b.startDate ?? '').localeCompare(a.endDate ?? a.startDate ?? ''))
  return { upcoming, past }
}
