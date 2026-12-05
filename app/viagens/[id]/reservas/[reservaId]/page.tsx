import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ActionForm } from '@/components/ActionForm'
import { BackBar } from '@/components/Bars'
import { ConfirmSubmit } from '@/components/ConfirmSubmit'
import { BookingForm } from '@/components/screens/BookingForm'
import { requireUser } from '@/lib/auth'
import { bookingFormDefaults } from '@/lib/bookings'
import { getBooking, getTrip } from '@/lib/data'
import { buttonClass, cardClass } from '@/lib/ui'
import { isUuid } from '@/lib/validation'
import { deleteBooking, saveBooking } from '../actions'

export const metadata: Metadata = { title: 'Editar reserva' }

export default async function EditBookingPage({ params }: { params: Promise<{ id: string; reservaId: string }> }) {
  const { id, reservaId } = await params
  if (!isUuid(id) || !isUuid(reservaId)) notFound()
  const user = await requireUser(`/viagens/${id}/reservas/${reservaId}`)

  const [trip, booking] = await Promise.all([getTrip(id), getBooking(reservaId)])
  if (!trip || !booking || booking.trip_id !== trip.id) notFound()

  const back = `/viagens/${trip.id}/reservas`
  const organizer = trip.trip_members.some((member) => member.user_id === user.id && member.role === 'organizador')
  const allowed = booking.created_by === user.id || organizer

  return (
    <>
      <BackBar href={back} label="Reservas" />
      <main className="mx-auto max-w-xl px-5 pb-16">
        {allowed ? (
          <>
            <h1 className="titulo-pagina mt-4">Editar reserva</h1>
            <p className="mt-1.5 text-[15px] text-nevoa">{trip.name}</p>
            <BookingForm
              mode="edit"
              tripId={trip.id}
              action={saveBooking.bind(null, trip.id, booking.id)}
              defaults={bookingFormDefaults(booking, trip.start_date)}
            />
            <section aria-labelledby="apagar" className={`${cardClass} mt-12 p-5`}>
              <h2 id="apagar" className="text-[17px] font-bold">
                Apagar reserva
              </h2>
              <p className="mt-1 text-[15px] leading-relaxed text-nevoa">Some da viagem para todo mundo.</p>
              <ActionForm action={deleteBooking.bind(null, trip.id, booking.id)} className="mt-4">
                <ConfirmSubmit label="Apagar reserva" confirmLabel="Apagar de vez" pendingLabel="Apagando…" />
              </ActionForm>
            </section>
          </>
        ) : (
          <>
            <h1 className="titulo-pagina mt-4">{booking.title}</h1>
            <section className={`${cardClass} mt-6 p-5`}>
              <p className="text-[16px] leading-relaxed">Só quem lançou a reserva ou quem organiza a viagem pode alterar.</p>
              <Link href={back} className={buttonClass('dark', 'mt-5')}>
                Voltar para as reservas
              </Link>
            </section>
          </>
        )}
      </main>
    </>
  )
}
