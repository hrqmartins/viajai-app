import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ActionForm } from '@/components/ActionForm'
import { BackBar } from '@/components/Bars'
import { ConfirmSubmit } from '@/components/ConfirmSubmit'
import { PlaceForm } from '@/components/screens/PlaceForm'
import { requireUser } from '@/lib/auth'
import { getPlace, getTrip } from '@/lib/data'
import { isPlaceCategory } from '@/lib/places'
import { buttonClass, cardClass } from '@/lib/ui'
import { isUuid } from '@/lib/validation'
import { deletePlace, updatePlace } from '../actions'

export const metadata: Metadata = { title: 'Editar lugar' }

export default async function EditPlacePage({ params }: { params: Promise<{ id: string; lugarId: string }> }) {
  const { id, lugarId } = await params
  if (!isUuid(id) || !isUuid(lugarId)) notFound()
  const user = await requireUser(`/viagens/${id}/lugares/${lugarId}`)

  const [trip, place] = await Promise.all([getTrip(id), getPlace(lugarId)])
  if (!trip || !place || place.trip_id !== trip.id) notFound()

  const back = `/viagens/${trip.id}/lugares`
  const organizer = trip.trip_members.some((member) => member.user_id === user.id && member.role === 'organizador')
  const allowed = place.created_by === user.id || organizer

  return (
    <>
      <BackBar href={back} label="Lugares" />
      <main className="mx-auto max-w-xl px-5 pb-16">
        {allowed ? (
          <>
            <h1 className="titulo-pagina mt-4">Editar lugar</h1>
            <p className="mt-1.5 text-[15px] text-nevoa">{trip.name}</p>
            <PlaceForm
              mode="edit"
              action={updatePlace.bind(null, trip.id, place.id)}
              defaults={{
                name: place.name,
                category: isPlaceCategory(place.category) ? place.category : 'outro',
                note: place.note ?? '',
              }}
            />
            <section aria-labelledby="apagar" className={`${cardClass} mt-12 p-5`}>
              <h2 id="apagar" className="text-[17px] font-bold">
                Apagar lugar
              </h2>
              <p className="mt-1 text-[15px] leading-relaxed text-nevoa">Some da lista junto com os votos e a foto.</p>
              <ActionForm action={deletePlace.bind(null, trip.id, place.id)} className="mt-4">
                <ConfirmSubmit label="Apagar lugar" confirmLabel="Apagar de vez" pendingLabel="Apagando…" />
              </ActionForm>
            </section>
          </>
        ) : (
          <>
            <h1 className="titulo-pagina mt-4">{place.name}</h1>
            <section className={`${cardClass} mt-6 p-5`}>
              <p className="text-[16px] leading-relaxed">
                Só quem sugeriu o lugar ou quem organiza a viagem pode alterar.
              </p>
              <Link href={back} className={buttonClass('dark', 'mt-5')}>
                Voltar para os lugares
              </Link>
            </section>
          </>
        )}
      </main>
    </>
  )
}
