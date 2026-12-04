import { daysBetween } from './trips'

export type TripInput = {
  name: string
  destination: string
  startDate: string | null
  endDate: string | null
  coverStyle: number
  code: string | null
}

type Result<T> = { ok: true; value: T } | { ok: false; error: string }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID.test(value)
}

export function isInviteToken(value: unknown): value is string {
  return typeof value === 'string' && /^[0-9a-f]{32}$/.test(value)
}

function text(formData: FormData, key: string): string {
  const value = formData.get(key)
  return typeof value === 'string' ? value.trim() : ''
}

/** Data real no formato AAAA-MM-DD (rejeita 31 de fevereiro). */
export function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
}

function isoDate(formData: FormData, key: string): string | null {
  const value = text(formData, key)
  return isIsoDate(value) ? value : null
}

export function tripFormValues(formData: FormData): Record<string, string> {
  return {
    name: text(formData, 'name'),
    destination: text(formData, 'destination'),
    start_date: text(formData, 'start_date'),
    end_date: text(formData, 'end_date'),
    cover_style: text(formData, 'cover_style'),
    code: text(formData, 'code').toUpperCase(),
  }
}

export function parseTripForm(formData: FormData): Result<TripInput> {
  const name = text(formData, 'name')
  const destination = text(formData, 'destination')
  const startDate = isoDate(formData, 'start_date')
  const endDate = isoDate(formData, 'end_date')
  const cover = Number(text(formData, 'cover_style') || '0')
  const code = text(formData, 'code').toUpperCase()

  if (!name) return { ok: false, error: 'Dê um nome para a viagem.' }
  if (name.length > 80) return { ok: false, error: 'O nome pode ter até 80 caracteres.' }
  if (!destination) return { ok: false, error: 'Diga para onde vocês vão.' }
  if (destination.length > 120) return { ok: false, error: 'O destino pode ter até 120 caracteres.' }
  if (startDate && endDate && endDate < startDate) {
    return { ok: false, error: 'A volta precisa ser no mesmo dia da ida ou depois.' }
  }
  if (startDate && endDate && daysBetween(startDate, endDate) > 366) {
    return { ok: false, error: 'A viagem pode durar até um ano.' }
  }
  if (code && !/^[A-Z]{3}$/.test(code)) {
    return { ok: false, error: 'O código precisa ter 3 letras, como TRC.' }
  }

  return {
    ok: true,
    value: {
      name,
      destination,
      startDate,
      endDate,
      coverStyle: Number.isInteger(cover) && cover >= 0 && cover <= 5 ? cover : 0,
      code: code || null,
    },
  }
}

export type ProfileInput = { displayName: string; pixKey: string | null }

export function parseProfileForm(formData: FormData): Result<ProfileInput> {
  const displayName = text(formData, 'display_name').replace(/\s+/g, ' ')
  const pixKey = text(formData, 'pix_key')
  if (!displayName) return { ok: false, error: 'Digite seu nome.' }
  if (displayName.length > 60) return { ok: false, error: 'O nome pode ter até 60 caracteres.' }
  if (pixKey.length > 77) return { ok: false, error: 'Essa chave Pix é longa demais. Confira e cole de novo.' }
  return { ok: true, value: { displayName, pixKey: pixKey || null } }
}

export function isEmail(value: string): boolean {
  return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}
