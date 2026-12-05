import type { Metadata } from 'next'
import { ShareScreen } from '@/components/screens/ShareScreen'
import { requireUser } from '@/lib/auth'
import { listTrips } from '@/lib/data'
import { extractUrl } from '@/lib/link-preview'
import { splitTrips, toPassData, todayISO } from '@/lib/trips'
import { firstParam } from '@/lib/urls'

export const metadata: Metadata = { title: 'Salvar lugar' }

type Query = { url?: string | string[]; text?: string | string[]; title?: string | string[] }

/**
 * Destino do "Compartilhar" do celular (Android, com o app instalado):
 * o Instagram ou o TikTok mandam o link para cá e a pessoa escolhe a viagem.
 */
export default async function SharePage({ searchParams }: { searchParams: Promise<Query> }) {
  const query = await searchParams
  const parts = { url: firstParam(query.url), text: firstParam(query.text), title: firstParam(query.title) }

  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(parts)) if (value) params.set(key, value.slice(0, 2000))
  const qs = params.toString()
  await requireUser(`/compartilhar${qs ? `?${qs}` : ''}`)

  const link = extractUrl([parts.url, parts.text, parts.title].filter(Boolean).join(' ').slice(0, 4000))
  const today = todayISO()
  const trips = link ? await listTrips() : []
  const { upcoming, past } = splitTrips(trips.map((trip) => toPassData(trip, today)))

  return <ShareScreen link={link} choices={[...upcoming, ...past]} />
}
