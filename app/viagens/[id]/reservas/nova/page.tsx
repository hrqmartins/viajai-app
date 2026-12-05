import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { BackBar } from '@/components/Bars'
import { BookingForm } from '@/components/screens/BookingForm'
import { requireUser } from '@/lib/auth'
import { bookingFormDefaults } from '@/lib/bookings'
import { getTrip } from '@/lib/data'
import { isUuid } from '@/lib/validation'
import { saveBooking } from '../actions'

export const metadata: Metadata = { title: 'Nova reserva' }

export default async function NewBookingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!isUuid(id)) notFound()
  await requireUser(`/viagens/${id}/reservas/nova`)
  const trip = await getTrip(id)
  if (!trip) notFound()

  return (
    <>
      <BackBar href={`/viagens/${trip.id}/reservas`} label="Reservas" />
      <main className="mx-auto max-w-xl px-5 pb-16">
        <h1 className="titulo-pagina mt-4">Nova reserva</h1>
        <p className="mt-1.5 text-[15px] text-nevoa">{trip.name}</p>
        <BookingForm
          mode="create"
          tripId={trip.id}
          action={saveBooking.bind(null, trip.id, null)}
          defaults={bookingFormDefaults(null, trip.start_date)}
        />
      </main>
    </>
  )
}
