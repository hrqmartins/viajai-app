import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { ActionForm } from '@/components/ActionForm'
import { BackBar } from '@/components/Bars'
import { ConfirmSubmit } from '@/components/ConfirmSubmit'
import { TripForm } from '@/components/screens/TripForm'
import { requireUser } from '@/lib/auth'
import { getTrip } from '@/lib/data'
import { todayISO } from '@/lib/trips'
import { cardClass } from '@/lib/ui'
import { isUuid } from '@/lib/validation'
import { deleteTrip, updateTrip } from '../../actions'

export const metadata: Metadata = { title: 'Editar viagem' }

export default async function EditTripPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!isUuid(id)) notFound()
  const user = await requireUser(`/viagens/${id}/editar`)
  const trip = await getTrip(id)
  if (!trip) notFound()

  const isOrganizer = trip.trip_members.some(
    (member) => member.user_id === user.id && member.role === 'organizador',
  )
  if (!isOrganizer) redirect(`/viagens/${id}`)

  return (
    <>
      <BackBar href={`/viagens/${trip.id}`} label="Voltar para a viagem" />
      <main className="mx-auto max-w-xl px-5 pb-16">
        <h1 className="titulo-pagina mt-4">Editar viagem</h1>
        <TripForm
          mode="edit"
          action={updateTrip.bind(null, trip.id)}
          today={todayISO()}
          defaults={{
            name: trip.name,
            destination: trip.destination,
            start_date: trip.start_date ?? '',
            end_date: trip.end_date ?? '',
            cover_style: String(trip.cover_style),
            code: trip.code ?? '',
          }}
        />

        <section className={`${cardClass} mt-12 p-5`} aria-labelledby="apagar">
          <h2 id="apagar" className="text-[17px] font-bold">
            Apagar viagem
          </h2>
          <p className="mt-1 text-[15px] leading-relaxed text-nevoa">
            Apaga a viagem para todo mundo, com convites e histórico. Não dá para desfazer.
          </p>
          <ActionForm action={deleteTrip.bind(null, trip.id)} className="mt-4">
            <ConfirmSubmit
              label="Apagar viagem"
              confirmLabel="Apagar para todos"
              pendingLabel="Apagando…"
              variant="danger"
            />
          </ActionForm>
        </section>
      </main>
    </>
  )
}
