import { daysBetween, firstName, memberToPerson, sortMembers, weekdayDate } from './trips'
import type { BookingRow, ChecklistItemRow, MemberRow, Person } from './types'

// Reservas (voo, hospedagem, carro…) e as listas da viagem.

export const BOOKING_KINDS = [
  { id: 'voo', label: 'Voo' },
  { id: 'hospedagem', label: 'Hospedagem' },
  { id: 'carro', label: 'Carro' },
  { id: 'transporte', label: 'Ônibus ou barco' },
  { id: 'ingresso', label: 'Ingresso' },
  { id: 'outro', label: 'Outro' },
] as const

export type BookingKind = (typeof BOOKING_KINDS)[number]['id']

export function isBookingKind(value: unknown): value is BookingKind {
  return BOOKING_KINDS.some((kind) => kind.id === value)
}

export function bookingKindLabel(kind: string): string {
  return BOOKING_KINDS.find((item) => item.id === kind)?.label ?? 'Outro'
}

// ---------------------------------------------------------------------------
// Formulário

export type BookingInput = {
  kind: BookingKind
  title: string
  code: string | null
  startsOn: string | null
  startsAt: string | null
  endsOn: string | null
  endsAt: string | null
  location: string | null
  url: string | null
  notes: string | null
  /** Arquivo já enviado ao Storage pelo navegador: <viagem>/<aleatório>.<ext> */
  filePath: string | null
  fileName: string | null
}

type Result<T> = { ok: true; value: T } | { ok: false; error: string }

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/
const UUID_PART = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'
export const BOOKING_FILE_PATH = new RegExp(`^${UUID_PART}/${UUID_PART}\\.(pdf|jpg|png|webp)$`)
export const BOOKING_FILE_TYPES: Record<string, 'pdf' | 'jpg' | 'png' | 'webp'> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}
export const BOOKING_FILE_MAX_BYTES = 10 * 1024 * 1024
const TIME = /^([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/

function shortTime(value: string | null | undefined): string | null {
  const match = value?.match(TIME)
  return match ? `${match[1]}:${match[2]}` : null
}

export function parseBookingForm(formData: FormData): Result<BookingInput> {
  const get = (key: string) => {
    const value = formData.get(key)
    return typeof value === 'string' ? value.trim() : ''
  }
  const kind = get('kind')
  const title = get('title').replace(/\s+/g, ' ')
  const code = get('code')
  const startsOn = get('starts_on')
  const startsAt = get('starts_at')
  const endsOn = get('ends_on')
  const endsAt = get('ends_at')
  const location = get('location')
  const url = get('url')
  const notes = get('notes')
  const filePath = get('file_path')
  const fileName = get('file_name').replace(/\s+/g, ' ').slice(0, 120)

  if (!isBookingKind(kind)) return { ok: false, error: 'Escolha o tipo da reserva.' }
  if (!title) return { ok: false, error: 'Dê um nome para a reserva, como "Voo de ida" ou o nome da pousada.' }
  if (title.length > 120) return { ok: false, error: 'O nome pode ter até 120 caracteres.' }
  if (code.length > 60) return { ok: false, error: 'O código pode ter até 60 caracteres.' }
  if ((startsOn && !ISO_DAY.test(startsOn)) || (endsOn && !ISO_DAY.test(endsOn))) {
    return { ok: false, error: 'Confira as datas.' }
  }
  if ((startsAt && !TIME.test(startsAt)) || (endsAt && !TIME.test(endsAt))) {
    return { ok: false, error: 'Confira os horários.' }
  }
  if (startsAt && !startsOn) return { ok: false, error: 'Coloque a data junto com o horário de início.' }
  if (endsAt && !endsOn) return { ok: false, error: 'Coloque a data junto com o horário de fim.' }
  if (startsOn && endsOn) {
    const order = daysBetween(startsOn, endsOn)
    const sameDayBackwards = order === 0 && startsAt && endsAt && shortTime(endsAt)! < shortTime(startsAt)!
    if (order < 0 || sameDayBackwards) return { ok: false, error: 'O fim precisa ser depois do começo.' }
  }
  if (location.length > 200) return { ok: false, error: 'O endereço pode ter até 200 caracteres.' }
  if (url) {
    let valid = false
    try {
      const parsed = new URL(url)
      valid = (parsed.protocol === 'https:' || parsed.protocol === 'http:') && !/\s/.test(url) && url.length <= 2000
    } catch {}
    if (!valid) return { ok: false, error: 'Esse link não parece válido. Copie de novo o endereço da reserva.' }
  }
  if (notes.length > 500) return { ok: false, error: 'As observações podem ter até 500 caracteres.' }
  if (filePath && (!BOOKING_FILE_PATH.test(filePath) || !fileName)) {
    return { ok: false, error: 'Não deu para anexar esse arquivo. Envie de novo.' }
  }

  return {
    ok: true,
    value: {
      kind,
      title,
      code: code || null,
      startsOn: startsOn || null,
      startsAt: startsOn ? shortTime(startsAt) : null,
      endsOn: endsOn || null,
      endsAt: endsOn ? shortTime(endsAt) : null,
      location: location || null,
      url: url || null,
      notes: notes || null,
      filePath: filePath || null,
      fileName: filePath ? fileName : null,
    },
  }
}

export type BookingFormValues = Record<
  | 'kind'
  | 'title'
  | 'code'
  | 'starts_on'
  | 'starts_at'
  | 'ends_on'
  | 'ends_at'
  | 'location'
  | 'url'
  | 'notes'
  | 'file_path'
  | 'file_name',
  string
>

export function bookingFormDefaults(row: BookingRow | null, startDate: string | null): BookingFormValues {
  return {
    kind: row?.kind ?? 'voo',
    title: row?.title ?? '',
    code: row?.code ?? '',
    starts_on: row ? (row.starts_on ?? '') : (startDate ?? ''),
    starts_at: shortTime(row?.starts_at) ?? '',
    ends_on: row?.ends_on ?? '',
    ends_at: shortTime(row?.ends_at) ?? '',
    location: row?.location ?? '',
    url: row?.url ?? '',
    notes: row?.notes ?? '',
    file_path: row?.file_path ?? '',
    file_name: row?.file_name ?? '',
  }
}

// ---------------------------------------------------------------------------
// Tela

export type BookingView = {
  id: string
  kind: BookingKind
  title: string
  code: string | null
  /** "sáb, 10 jul · 06:40 → 09:55" */
  when: string | null
  /** "7 noites", para hospedagem. */
  nights: string | null
  location: string | null
  url: string | null
  notes: string | null
  /** Nome do PDF ou da foto anexada. */
  fileName: string | null
  addedBy: string
  canEdit: boolean
  past: boolean
}

export type ChecklistItemView = {
  id: string
  body: string
  done: boolean
  assignee: Person | null
  mine: boolean
  canDelete: boolean
  canRelease: boolean
}

export type BookingsView = {
  tripId: string
  bookings: BookingView[]
  tripList: ChecklistItemView[]
  tripListDone: number
  myList: ChecklistItemView[]
  people: Person[]
}

/** Quando a reserva começa e termina, do jeito mais curto que ainda é claro. */
export function bookingWhen(row: Pick<BookingRow, 'starts_on' | 'starts_at' | 'ends_on' | 'ends_at'>): string | null {
  const startTime = shortTime(row.starts_at)
  const endTime = shortTime(row.ends_at)
  if (!row.starts_on) return row.ends_on ? `até ${weekdayDate(row.ends_on)}${endTime ? ` · ${endTime}` : ''}` : null
  const start = `${weekdayDate(row.starts_on)}${startTime ? ` · ${startTime}` : ''}`
  if (!row.ends_on) return start
  if (row.ends_on === row.starts_on) return endTime ? `${start} → ${endTime}` : start
  return `${start} → ${weekdayDate(row.ends_on)}${endTime ? ` · ${endTime}` : ''}`
}

export function buildBookingsView({
  tripId,
  members,
  myId,
  bookings,
  items,
  today,
}: {
  tripId: string
  members: MemberRow[]
  myId: string
  bookings: BookingRow[]
  items: ChecklistItemRow[]
  today: string
}): BookingsView {
  const sorted = sortMembers(members)
  const people = new Map(sorted.map((member) => [member.user_id, memberToPerson(member)]))
  const isOrganizer = sorted.some((member) => member.user_id === myId && member.role === 'organizador')

  const ordered = [...bookings].sort((a, b) => {
    if (a.starts_on && b.starts_on && a.starts_on !== b.starts_on) return a.starts_on.localeCompare(b.starts_on)
    if (a.starts_on && !b.starts_on) return -1
    if (!a.starts_on && b.starts_on) return 1
    return (shortTime(a.starts_at) ?? '99').localeCompare(shortTime(b.starts_at) ?? '99') || a.created_at.localeCompare(b.created_at)
  })

  const views: BookingView[] = ordered.map((row) => {
    const kind = isBookingKind(row.kind) ? row.kind : 'outro'
    const nightCount = kind === 'hospedagem' && row.starts_on && row.ends_on ? daysBetween(row.starts_on, row.ends_on) : 0
    const adder = row.created_by ? people.get(row.created_by) : undefined
    const lastDay = row.ends_on ?? row.starts_on
    return {
      id: row.id,
      kind,
      title: row.title,
      code: row.code,
      when: bookingWhen(row),
      nights: nightCount > 0 ? `${nightCount} ${nightCount === 1 ? 'noite' : 'noites'}` : null,
      location: row.location,
      url: row.url,
      notes: row.notes,
      fileName: row.file_path ? row.file_name : null,
      addedBy: row.created_by === myId ? 'Você lançou' : adder ? `${firstName(adder.name)} lançou` : 'Lançada por quem saiu',
      canEdit: row.created_by === myId || isOrganizer,
      past: lastDay ? daysBetween(lastDay, today) > 0 : false,
    }
  })

  const toView = (item: ChecklistItemRow): ChecklistItemView => {
    const assignee = item.assignee_id ? (people.get(item.assignee_id) ?? null) : null
    return {
      id: item.id,
      body: item.body,
      done: item.done,
      assignee,
      mine: item.assignee_id === myId,
      canDelete: item.owner_id !== null || item.created_by === myId || isOrganizer,
      canRelease: assignee !== null && (item.assignee_id === myId || isOrganizer),
    }
  }
  const tripList = items.filter((item) => item.owner_id === null).map(toView)
  const myList = items.filter((item) => item.owner_id === myId).map(toView)

  return {
    tripId,
    // Primeiro o que ainda vai acontecer; as que já passaram vão para o fim.
    bookings: [...views.filter((view) => !view.past), ...views.filter((view) => view.past)],
    tripList,
    tripListDone: tripList.filter((item) => item.done).length,
    myList,
    people: sorted.map((member) => people.get(member.user_id) as Person),
  }
}
