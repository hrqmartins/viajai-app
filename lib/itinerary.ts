import { isPlaceCategory, isVote, mapsLink, photoUrl, tilesFrom, worldPixel, type MapTile, type PlaceCategory } from './places'
import { shortDate, tripDays, weekdayDate } from './trips'
import type { ItineraryPlaceRow, MemberRow } from './types'

// Roteiro: os lugares do grupo distribuídos nos dias da viagem, com a rota de cada dia.

export type Stop = {
  id: string
  name: string
  category: PlaceCategory
  /** "09:30", ou nulo quando não tem horário. */
  time: string | null
  lat: number | null
  lng: number | null
  /** Número no mapa (só para paradas com ponto). */
  number: number | null
  mapsUrl: string
  photoUrl: string | null
  /** "1,2 km até a próxima", quando as duas paradas têm ponto. */
  nextDistance: string | null
}

export type ItineraryDay = {
  date: string
  index: number
  /** "sáb, 13 fev" */
  label: string
  /** "sáb" e "13" para o seletor de dias. */
  weekday: string
  dayOfMonth: string
  stops: Stop[]
  /** Rota no Google Maps com as paradas do dia (duas ou mais com ponto). */
  routeUrl: string | null
}

export type Candidate = {
  id: string
  name: string
  category: PlaceCategory
  bora: number
  talvez: number
  photoUrl: string | null
  /** O lugar estava num dia que saiu das datas da viagem ("14 fev"). */
  staleDay: string | null
}

export type ItineraryView = {
  tripId: string
  days: ItineraryDay[]
  selected: ItineraryDay
  scheduledCount: number
  totalPlaces: number
  candidates: Candidate[]
}

export type RoutePoint = { lat: number; lng: number; number: number }

// ---------------------------------------------------------------------------
// Distâncias

/** Distância em linha reta, em metros. */
export function distanceMeters(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = Math.PI / 180
  const dLat = (b.lat - a.lat) * rad
  const dLng = (b.lng - a.lng) * rad
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2
  return 2 * 6_371_000 * Math.asin(Math.min(1, Math.sqrt(h)))
}

export function formatDistance(meters: number): string {
  if (meters < 950) return `${Math.max(10, Math.round(meters / 10) * 10)} m`
  const km = meters / 1000
  return km < 10 ? `${km.toFixed(1).replace('.', ',')} km` : `${Math.round(km)} km`
}

/** Rota do dia no Google Maps: origem, destino e até 8 paradas no meio. */
export function routeLink(points: { lat: number; lng: number }[]): string | null {
  if (points.length < 2) return null
  const at = (point: { lat: number; lng: number }) => `${point.lat},${point.lng}`
  const middle = points.slice(1, -1).slice(0, 8).map(at)
  const params = new URLSearchParams({ api: '1', origin: at(points[0]), destination: at(points[points.length - 1]) })
  if (middle.length > 0) params.set('waypoints', middle.join('|'))
  return `https://www.google.com/maps/dir/?${params.toString()}`
}

// ---------------------------------------------------------------------------
// Mapa da rota

export type RouteFrame = {
  zoom: number
  tiles: MapTile[]
  points: { x: number; y: number; number: number }[]
}

/** Escolhe o zoom e a janela do mapa para caberem todas as paradas, com folga nas bordas. */
export function frameRoute(points: RoutePoint[], width: number, height: number, padding = 34): RouteFrame | null {
  if (points.length === 0) return null
  const fits = (zoom: number) => {
    const pixels = points.map((point) => worldPixel(point.lat, point.lng, zoom))
    const xs = pixels.map((pixel) => pixel.x)
    const ys = pixels.map((pixel) => pixel.y)
    return Math.max(...xs) - Math.min(...xs) <= width - 2 * padding && Math.max(...ys) - Math.min(...ys) <= height - 2 * padding
  }
  let zoom = points.length === 1 ? 15 : 16
  while (zoom > 3 && !fits(zoom)) zoom -= 1

  const pixels = points.map((point) => worldPixel(point.lat, point.lng, zoom))
  const xs = pixels.map((pixel) => pixel.x)
  const ys = pixels.map((pixel) => pixel.y)
  const originX = (Math.min(...xs) + Math.max(...xs)) / 2 - width / 2
  const originY = (Math.min(...ys) + Math.max(...ys)) / 2 - height / 2
  return {
    zoom,
    tiles: tilesFrom(originX, originY, zoom, width, height),
    points: pixels.map((pixel, index) => ({
      x: Math.round(pixel.x - originX),
      y: Math.round(pixel.y - originY),
      number: points[index].number,
    })),
  }
}

// ---------------------------------------------------------------------------
// Tela

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/

/** "09:30:00" do banco vira "09:30". */
function shortTime(value: string | null): string | null {
  const match = value?.match(/^(\d{2}):(\d{2})/)
  return match ? `${match[1]}:${match[2]}` : null
}

/** Dia aberto na tela: o pedido no link, hoje durante a viagem, ou o primeiro. */
export function pickDay(days: string[], requested: string | undefined, today: string): string {
  if (requested && ISO_DAY.test(requested) && days.includes(requested)) return requested
  if (days.includes(today)) return today
  return days[0]
}

export function buildItineraryView({
  tripId,
  startDate,
  endDate,
  members,
  places,
  destination,
  today,
  photoBase,
  requestedDay,
}: {
  tripId: string
  startDate: string
  endDate: string | null
  members: MemberRow[]
  places: ItineraryPlaceRow[]
  destination: string
  today: string
  photoBase: string | undefined
  requestedDay: string | undefined
}): ItineraryView {
  const dates = tripDays(startDate, endDate)
  const inTrip = new Set(dates)
  const people = new Set(members.map((member) => member.user_id))

  const votes = (place: ItineraryPlaceRow) => {
    const counts = { bora: 0, talvez: 0 }
    for (const vote of place.place_votes ?? []) {
      if (!people.has(vote.user_id) || !isVote(vote.vote)) continue
      if (vote.vote === 'bora') counts.bora += 1
      if (vote.vote === 'talvez') counts.talvez += 1
    }
    return counts
  }
  const categoryOf = (place: ItineraryPlaceRow): PlaceCategory =>
    isPlaceCategory(place.category) ? place.category : 'outro'

  const byDay = new Map<string, ItineraryPlaceRow[]>()
  const candidates: Candidate[] = []
  for (const place of places) {
    if (place.day && inTrip.has(place.day)) {
      byDay.set(place.day, [...(byDay.get(place.day) ?? []), place])
      continue
    }
    const { bora, talvez } = votes(place)
    candidates.push({
      id: place.id,
      name: place.name,
      category: categoryOf(place),
      bora,
      talvez,
      photoUrl: photoUrl(photoBase, place.photo_path),
      staleDay: place.day ? shortDate(place.day) : null,
    })
  }
  candidates.sort((a, b) => b.bora - a.bora || b.talvez - a.talvez || a.name.localeCompare(b.name, 'pt-BR'))

  const days: ItineraryDay[] = dates.map((date, index) => {
    const rows = [...(byDay.get(date) ?? [])].sort((a, b) => {
      const ta = shortTime(a.start_time)
      const tb = shortTime(b.start_time)
      if (ta && tb && ta !== tb) return ta.localeCompare(tb)
      if (ta && !tb) return -1
      if (!ta && tb) return 1
      return (a.scheduled_at ?? '').localeCompare(b.scheduled_at ?? '') || a.name.localeCompare(b.name, 'pt-BR')
    })

    let number = 0
    const stops: Stop[] = rows.map((place) => {
      const located = place.lat !== null && place.lng !== null
      return {
        id: place.id,
        name: place.name,
        category: categoryOf(place),
        time: shortTime(place.start_time),
        lat: place.lat,
        lng: place.lng,
        number: located ? (number += 1) : null,
        mapsUrl: mapsLink(place.name, destination, place.lat, place.lng),
        photoUrl: photoUrl(photoBase, place.photo_path),
        nextDistance: null,
      }
    })

    const located = stops.filter((stop) => stop.number !== null) as (Stop & { lat: number; lng: number })[]
    located.forEach((stop, i) => {
      const next = located[i + 1]
      if (next) stop.nextDistance = `${formatDistance(distanceMeters(stop, next))} até a próxima`
    })

    const label = weekdayDate(date)
    const [weekday, dayOfMonth] = [label.split(',')[0], String(Number(date.slice(8, 10)))]
    return { date, index: index + 1, label, weekday, dayOfMonth, stops, routeUrl: routeLink(located) }
  })

  const selectedDate = pickDay(dates, requestedDay, today)
  const selected = days.find((day) => day.date === selectedDate) ?? days[0]
  return {
    tripId,
    days,
    selected,
    scheduledCount: days.reduce((total, day) => total + day.stops.length, 0),
    totalPlaces: places.length,
    candidates,
  }
}

/** Pontos do mapa da rota de um dia. */
export function routePoints(day: ItineraryDay): RoutePoint[] {
  return day.stops.flatMap((stop) =>
    stop.number !== null && stop.lat !== null && stop.lng !== null
      ? [{ lat: stop.lat, lng: stop.lng, number: stop.number }]
      : [],
  )
}

// ---------------------------------------------------------------------------
// Formulário

export type ScheduleInput = { placeId: string; day: string | null; time: string | null }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function parseScheduleForm(formData: FormData): ScheduleInput | null {
  const get = (key: string) => {
    const value = formData.get(key)
    return typeof value === 'string' ? value.trim() : ''
  }
  const placeId = get('place_id')
  const day = get('day')
  const time = get('time')
  if (!UUID.test(placeId)) return null
  if (day && !ISO_DAY.test(day)) return null
  const timeMatch = time.match(/^([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/)
  if (time && !timeMatch) return null
  return {
    placeId,
    day: day || null,
    time: day && timeMatch ? `${timeMatch[1]}:${timeMatch[2]}` : null,
  }
}
