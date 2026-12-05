import { notFound } from 'next/navigation'
import { ItineraryScreen } from '@/components/screens/ItineraryScreen'
import { ItineraryPreview } from '@/components/screens/TabPreviews'
import { requireUser } from '@/lib/auth'
import { getTrip, listItinerary } from '@/lib/data'
import { friendlyError } from '@/lib/errors'
import { buildItineraryView } from '@/lib/itinerary'
import { todayISO } from '@/lib/trips'
import { firstParam } from '@/lib/urls'
import { isUuid } from '@/lib/validation'
import { schedulePlace } from '../../roteiro/actions'

const ERRORS: Record<string, string> = {
  formato: 'Confira o dia e o horário e tente de novo.',
  falhou: 'Não deu certo agora. Tente de novo em instantes.',
}

export default async function ItineraryPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ dia?: string | string[]; erro?: string | string[] }>
}) {
  const { id } = await params
  if (!isUuid(id)) notFound()
  const user = await requireUser(`/viagens/${id}/roteiro`)

  const [trip, places, query] = await Promise.all([getTrip(id), listItinerary(id), searchParams])
  if (!trip) notFound()

  const canEdit = trip.trip_members.some(
    (member) => member.user_id === user.id && member.role === 'organizador',
  )

  // Sem datas não há dias; sem a migração do roteiro, fica a prévia dos dias.
  if (!trip.start_date || places === null) {
    return <ItineraryPreview tripId={trip.id} startDate={trip.start_date} endDate={trip.end_date} canEdit={canEdit} />
  }

  const view = buildItineraryView({
    tripId: trip.id,
    startDate: trip.start_date,
    endDate: trip.end_date,
    members: trip.trip_members,
    places,
    destination: trip.destination,
    today: todayISO(),
    photoBase: process.env.NEXT_PUBLIC_SUPABASE_URL,
    requestedDay: firstParam(query.dia),
  })

  const errorCode = firstParam(query.erro)
  const error = errorCode ? (ERRORS[errorCode] ?? friendlyError({ message: errorCode })) : null

  return <ItineraryScreen view={view} action={schedulePlace.bind(null, trip.id)} error={error} />
}
