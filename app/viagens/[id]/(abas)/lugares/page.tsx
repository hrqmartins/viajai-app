import { notFound } from 'next/navigation'
import { PinMark } from '@/components/Logo'
import { PlacesScreen } from '@/components/screens/PlacesScreen'
import { requireUser } from '@/lib/auth'
import { getTrip, listItinerary, listPlaces } from '@/lib/data'
import { buildPlacesView } from '@/lib/places'
import { todayISO } from '@/lib/trips'
import { cardClass } from '@/lib/ui'
import { firstParam } from '@/lib/urls'
import { isUuid } from '@/lib/validation'
import { votePlace } from '../../lugares/actions'

export default async function PlacesPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ ordem?: string | string[]; filtro?: string | string[] }>
}) {
  const { id } = await params
  if (!isUuid(id)) notFound()
  const user = await requireUser(`/viagens/${id}/lugares`)

  // Com o roteiro no banco, os lugares já vêm com o dia; sem ele, só os lugares.
  const [trip, withDays, query] = await Promise.all([getTrip(id), listItinerary(id), searchParams])
  if (!trip) notFound()
  const places = withDays ?? (await listPlaces(id))
  if (places === null) return <PlacesWarmingUp />

  const view = buildPlacesView({
    tripId: trip.id,
    members: trip.trip_members,
    myId: user.id,
    places,
    destination: trip.destination,
    today: todayISO(),
    photoBase: process.env.NEXT_PUBLIC_SUPABASE_URL,
    sort: firstParam(query.ordem) === 'recentes' ? 'recentes' : 'votos',
    filter: firstParam(query.filtro) === 'sem-voto' ? 'sem-voto' : 'todos',
    startDate: trip.start_date,
    endDate: trip.end_date,
  })

  return <PlacesScreen view={view} voteAction={votePlace.bind(null, trip.id)} />
}

/** Só aparece no intervalo entre publicar o app e preparar o banco para os lugares. */
function PlacesWarmingUp() {
  return (
    <section className={`${cardClass} mt-6 p-5 text-center`}>
      <PinMark size={40} className="mx-auto" />
      <h1 className="titulo-secao mt-3">Lugares está quase no ar</h1>
      <p className="mt-2 text-[16px] leading-relaxed">Estamos terminando de ligar esta aba. Volte daqui a pouco.</p>
    </section>
  )
}
