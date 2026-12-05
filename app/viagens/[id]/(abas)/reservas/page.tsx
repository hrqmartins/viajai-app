import { notFound } from 'next/navigation'
import { BookingsScreen } from '@/components/screens/BookingsScreen'
import { BookingsPreview } from '@/components/screens/TabPreviews'
import { requireUser } from '@/lib/auth'
import { buildBookingsView } from '@/lib/bookings'
import { getTrip, listBookings, listChecklist } from '@/lib/data'
import { friendlyError } from '@/lib/errors'
import { todayISO } from '@/lib/trips'
import { firstParam } from '@/lib/urls'
import { isUuid } from '@/lib/validation'
import {
  addChecklistItem,
  claimChecklistItem,
  deleteChecklistItem,
  setChecklistDone,
} from '../../reservas/actions'

const ERRORS: Record<string, string> = {
  item: 'Escreva o item com até 140 caracteres.',
  falhou: 'Não deu certo agora. Tente de novo em instantes.',
  forbidden: 'Só quem criou o item, quem está com ele ou quem organiza a viagem pode fazer isso.',
}

export default async function BookingsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ erro?: string | string[] }>
}) {
  const { id } = await params
  if (!isUuid(id)) notFound()
  const user = await requireUser(`/viagens/${id}/reservas`)

  const [trip, bookings, items, query] = await Promise.all([getTrip(id), listBookings(id), listChecklist(id), searchParams])
  if (!trip) notFound()
  // Sem a migração das reservas, a aba continua explicando o que vem.
  if (bookings === null || items === null) return <BookingsPreview />

  const view = buildBookingsView({
    tripId: trip.id,
    members: trip.trip_members,
    myId: user.id,
    bookings,
    items,
    today: todayISO(),
  })
  const errorCode = firstParam(query.erro)
  const error = errorCode ? (ERRORS[errorCode] ?? friendlyError({ message: errorCode })) : null

  return (
    <BookingsScreen
      view={view}
      error={error}
      actions={{
        addShared: addChecklistItem.bind(null, trip.id, false),
        addPersonal: addChecklistItem.bind(null, trip.id, true),
        setDone: setChecklistDone.bind(null, trip.id),
        claim: claimChecklistItem.bind(null, trip.id),
        remove: deleteChecklistItem.bind(null, trip.id),
      }}
    />
  )
}
