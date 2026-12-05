import { daysBetween, firstName, memberToPerson, sortMembers, weekdayDate } from './trips'
import type { MemberRow, Person, PlaceRow } from './types'

// ---------------------------------------------------------------------------
// Categorias, origens e votos

export const PLACE_CATEGORIES = [
  { id: 'passeio', label: 'Passeio' },
  { id: 'comida', label: 'Comida' },
  { id: 'praia', label: 'Praia' },
  { id: 'noite', label: 'Noite' },
  { id: 'compras', label: 'Compras' },
  { id: 'outro', label: 'Outro' },
] as const

export type PlaceCategory = (typeof PLACE_CATEGORIES)[number]['id']

export function isPlaceCategory(value: unknown): value is PlaceCategory {
  return PLACE_CATEGORIES.some((category) => category.id === value)
}

export const PLACE_SOURCES = ['instagram', 'tiktok', 'maps', 'youtube', 'site', 'manual'] as const
export type PlaceSource = (typeof PLACE_SOURCES)[number]

export function isPlaceSource(value: unknown): value is PlaceSource {
  return (PLACE_SOURCES as readonly unknown[]).includes(value)
}

export const VOTES = [
  { id: 'bora', label: 'Bora' },
  { id: 'talvez', label: 'Talvez' },
  { id: 'nao', label: 'Não' },
] as const

export type Vote = (typeof VOTES)[number]['id']

export function isVote(value: unknown): value is Vote {
  return VOTES.some((vote) => vote.id === value)
}

/** Primeiro palpite de categoria pelo nome ou pela legenda. A pessoa pode trocar. */
export function guessCategory(text: string | null | undefined): PlaceCategory | null {
  const value = (text ?? '').toLowerCase()
  if (!value) return null
  if (/restaurante|bistr[ôo]|caf[eé]\b|cafeteria|pizzaria|sorveteria|padaria|gastronomia|comida|culin[áa]ria|lanchonete|hamburgueria|churrascaria|boteco|food|restaurant/.test(value)) return 'comida'
  if (/\bpraia\b|beach|piscinas? natura(l|is)|mergulho|snorkel|\borla\b|\bilha\b/.test(value)) return 'praia'
  if (/balada|boate|\bbar\b|\bpub\b|show|festa|forr[óo]|samba|club\b|nightlife|luau/.test(value)) return 'noite'
  if (/\bloja\b|feira|mercado|shopping|artesanato|brech[óo]|outlet/.test(value)) return 'compras'
  if (/trilha|cachoeira|mirante|passeio|museu|parque|tour|igreja|centro hist[óo]rico|barco|escuna|aventura/.test(value)) return 'passeio'
  return null
}

// ---------------------------------------------------------------------------
// Formulários

type Result<T> = { ok: true; value: T } | { ok: false; error: string }

function text(formData: FormData, key: string): string {
  const value = formData.get(key)
  return typeof value === 'string' ? value.trim() : ''
}

function httpUrl(value: string): string | null {
  if (!value || value.length > 2000) return null
  try {
    const url = new URL(value)
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.toString() : null
  } catch {
    return null
  }
}

export type PlaceDetailsInput = { name: string; category: PlaceCategory; note: string | null }

export type PlaceInput = PlaceDetailsInput & {
  url: string | null
  source: PlaceSource
  siteName: string | null
  imageUrl: string | null
  lat: number | null
  lng: number | null
}

export function parsePlaceDetails(formData: FormData): Result<PlaceDetailsInput> {
  const name = text(formData, 'name').replace(/\s+/g, ' ')
  if (!name) return { ok: false, error: 'Dê um nome para o lugar.' }
  if (name.length > 120) return { ok: false, error: 'O nome pode ter até 120 caracteres.' }
  const note = text(formData, 'note')
  if (note.length > 280) return { ok: false, error: 'O "por que ir" pode ter até 280 caracteres.' }
  const category = text(formData, 'category')
  return {
    ok: true,
    value: { name, category: isPlaceCategory(category) ? category : 'passeio', note: note || null },
  }
}

export function parsePlaceForm(formData: FormData): Result<PlaceInput> {
  const details = parsePlaceDetails(formData)
  if (!details.ok) return details

  const rawUrl = text(formData, 'url')
  const url = httpUrl(rawUrl)
  if (rawUrl && !url) return { ok: false, error: 'Esse link não parece válido. Confira e cole de novo.' }

  const rawSource = text(formData, 'source')
  const source: PlaceSource = url ? (isPlaceSource(rawSource) && rawSource !== 'manual' ? rawSource : 'site') : 'manual'

  const lat = Number(text(formData, 'lat'))
  const lng = Number(text(formData, 'lng'))
  const hasPoint =
    text(formData, 'lat') !== '' && text(formData, 'lng') !== '' &&
    Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180

  return {
    ok: true,
    value: {
      ...details.value,
      url,
      source,
      siteName: url ? text(formData, 'site_name').slice(0, 80) || null : null,
      imageUrl: url ? httpUrl(text(formData, 'image_url')) : null,
      lat: hasPoint ? lat : null,
      lng: hasPoint ? lng : null,
    },
  }
}

// ---------------------------------------------------------------------------
// Mapa: pedaços (tiles) do OpenStreetMap em volta de um ponto

export const TILE_SIZE = 256

export function worldPixel(lat: number, lng: number, zoom: number): { x: number; y: number } {
  const scale = TILE_SIZE * 2 ** zoom
  const sin = Math.min(Math.max(Math.sin((lat * Math.PI) / 180), -0.9999), 0.9999)
  return {
    x: ((lng + 180) / 360) * scale,
    y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * scale,
  }
}

export type MapTile = { key: string; url: string; left: number; top: number }

/** Tiles que cobrem uma janela width×height centrada no ponto (left/top relativos ao canto da janela). */
export function tilesAround(lat: number, lng: number, zoom: number, width: number, height: number): MapTile[] {
  const center = worldPixel(lat, lng, zoom)
  return tilesFrom(center.x - width / 2, center.y - height / 2, zoom, width, height)
}

/** Tiles que cobrem a janela width×height cujo canto de cima à esquerda é (originX, originY). */
export function tilesFrom(originX: number, originY: number, zoom: number, width: number, height: number): MapTile[] {
  const count = 2 ** zoom
  const tiles: MapTile[] = []
  for (let ty = Math.floor(originY / TILE_SIZE); ty <= Math.floor((originY + height - 1) / TILE_SIZE); ty += 1) {
    if (ty < 0 || ty >= count) continue
    for (let tx = Math.floor(originX / TILE_SIZE); tx <= Math.floor((originX + width - 1) / TILE_SIZE); tx += 1) {
      const wrapped = ((tx % count) + count) % count
      tiles.push({
        key: `${zoom}/${tx}/${ty}`,
        url: `https://tile.openstreetmap.org/${zoom}/${wrapped}/${ty}.png`,
        left: Math.round(tx * TILE_SIZE - originX),
        top: Math.round(ty * TILE_SIZE - originY),
      })
    }
  }
  return tiles
}

/** Abre no Google Maps (no celular, abre o app): pelo ponto ou pelo nome + destino. */
export function mapsLink(name: string, destination: string, lat: number | null, lng: number | null): string {
  const query = lat !== null && lng !== null ? `${lat},${lng}` : `${name}, ${destination}`
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`
}

export function photoUrl(baseUrl: string | undefined, path: string | null): string | null {
  if (!path || !baseUrl) return null
  return `${baseUrl.replace(/\/+$/, '')}/storage/v1/object/public/lugares/${path}`
}

// ---------------------------------------------------------------------------
// Tela de lugares

export type PlacesSort = 'votos' | 'recentes'
export type PlacesFilter = 'todos' | 'sem-voto'

export type PlaceView = {
  id: string
  name: string
  category: PlaceCategory
  note: string | null
  url: string | null
  source: PlaceSource
  sourceLabel: string | null
  photoUrl: string | null
  lat: number | null
  lng: number | null
  mapsUrl: string
  addedLine: string
  counts: Record<Vote, number>
  myVote: Vote | null
  boraPeople: Person[]
  canEdit: boolean
  favorite: boolean
  /** Dia do roteiro em que o lugar está ("Dia 2", "dom, 14 fev"), se estiver. */
  scheduled: { day: string; label: string; date: string } | null
}

export type PlacesView = {
  tripId: string
  total: number
  missingMyVote: number
  sort: PlacesSort
  filter: PlacesFilter
  places: PlaceView[]
}

function sourceLabel(source: PlaceSource, siteName: string | null): string | null {
  if (source === 'manual') return null
  if (source === 'instagram') return 'Instagram'
  if (source === 'tiktok') return 'TikTok'
  if (source === 'maps') return 'Google Maps'
  if (source === 'youtube') return 'YouTube'
  return siteName
}

/** Data local (São Paulo) de um carimbo de tempo do banco. */
function localDate(timestamp: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(timestamp))
}

/** Em que dia do roteiro o lugar está, se a linha trouxer o dia e ele estiver nas datas. */
function scheduleOf(
  place: PlaceRow & { day?: string | null },
  startDate: string | null,
  endDate: string | null,
): { day: string; label: string; date: string } | null {
  if (!place.day || !startDate) return null
  const index = daysBetween(startDate, place.day)
  if (index < 0 || place.day > (endDate ?? startDate)) return null
  return { day: place.day, label: `Dia ${index + 1}`, date: weekdayDate(place.day) }
}

export function addedAgo(timestamp: string, today: string): string {
  const days = daysBetween(localDate(timestamp), today)
  if (days <= 0) return 'hoje'
  if (days === 1) return 'ontem'
  if (days < 30) return `há ${days} dias`
  const months = Math.round(days / 30)
  return months <= 1 ? 'há um mês' : `há ${months} meses`
}

export function buildPlacesView({
  tripId,
  members,
  myId,
  places,
  destination,
  today,
  photoBase,
  sort,
  filter,
  startDate = null,
  endDate = null,
}: {
  tripId: string
  members: MemberRow[]
  myId: string
  places: PlaceRow[]
  destination: string
  today: string
  photoBase: string | undefined
  sort: PlacesSort
  filter: PlacesFilter
  /** Datas da viagem, para mostrar em que dia do roteiro cada lugar está. */
  startDate?: string | null
  endDate?: string | null
}): PlacesView {
  const sorted = sortMembers(members)
  const people = new Map(sorted.map((member) => [member.user_id, memberToPerson(member)]))
  const isOrganizer = sorted.some((member) => member.user_id === myId && member.role === 'organizador')

  const entries = places.map((place) => {
    const counts: Record<Vote, number> = { bora: 0, talvez: 0, nao: 0 }
    const boraPeople: Person[] = []
    let myVote: Vote | null = null
    for (const vote of place.place_votes ?? []) {
      // Só conta o voto de quem ainda está na viagem.
      if (!people.has(vote.user_id) || !isVote(vote.vote)) continue
      counts[vote.vote] += 1
      if (vote.vote === 'bora') boraPeople.push(people.get(vote.user_id) as Person)
      if (vote.user_id === myId) myVote = vote.vote
    }
    const adder = place.created_by ? people.get(place.created_by) : undefined
    const who = place.created_by === myId ? 'Você sugeriu' : adder ? `${firstName(adder.name)} sugeriu` : 'Sugerido'
    const category = isPlaceCategory(place.category) ? place.category : 'outro'
    const source = isPlaceSource(place.source) ? place.source : 'site'
    const view: PlaceView = {
      id: place.id,
      name: place.name,
      category,
      note: place.note,
      url: place.url,
      source,
      sourceLabel: sourceLabel(source, place.site_name),
      photoUrl: photoUrl(photoBase, place.photo_path),
      lat: place.lat,
      lng: place.lng,
      mapsUrl: mapsLink(place.name, destination, place.lat, place.lng),
      addedLine: `${who} ${addedAgo(place.created_at, today)}`,
      counts,
      myVote,
      boraPeople,
      canEdit: place.created_by === myId || isOrganizer,
      favorite: false,
      scheduled: scheduleOf(place, startDate, endDate),
    }
    return { view, createdAt: place.created_at }
  })

  type Entry = (typeof entries)[number]
  const newest = (a: Entry, b: Entry) => b.createdAt.localeCompare(a.createdAt)
  const byVotes = (a: Entry, b: Entry) =>
    b.view.counts.bora - a.view.counts.bora ||
    b.view.counts.talvez - a.view.counts.talvez ||
    a.view.counts.nao - b.view.counts.nao ||
    newest(a, b)
  const ranked = [...entries].sort(byVotes)
  // O favorito do grupo: o mais votado, com pelo menos 2 "Bora" e sem empate.
  const [first, second] = ranked
  if (first && first.view.counts.bora >= 2 && (!second || second.view.counts.bora < first.view.counts.bora)) {
    first.view.favorite = true
  }

  const ordered = sort === 'recentes' ? [...entries].sort(newest) : ranked
  const views = ordered.map((entry) => entry.view)
  const missingMyVote = views.filter((view) => view.myVote === null).length

  return {
    tripId,
    total: views.length,
    missingMyVote,
    sort,
    filter,
    places: filter === 'sem-voto' ? views.filter((view) => view.myVote === null) : views,
  }
}
