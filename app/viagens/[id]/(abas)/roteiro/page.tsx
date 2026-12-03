import { notFound } from 'next/navigation'
import { ItineraryPreview } from '@/components/screens/TabPreviews'
import { requireUser } from '@/lib/auth'
import { getTrip } from '@/lib/data'
import { isUuid } from '@/lib/validation'

export default async function ItineraryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!isUuid(id)) notFound()
  const user = await requireUser(`/viagens/${id}/roteiro`)
  const trip = await getTrip(id)
  if (!trip) notFound()

  const canEdit = trip.trip_members.some(
    (member) => member.user_id === user.id && member.role === 'organizador',
  )

  return (
    <ItineraryPreview
      tripId={trip.id}
      startDate={trip.start_date}
      endDate={trip.end_date}
      canEdit={canEdit}
    />
  )
}
