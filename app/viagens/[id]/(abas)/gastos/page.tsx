import { notFound } from 'next/navigation'
import { ExpensesScreen } from '@/components/screens/ExpensesScreen'
import { requireUser } from '@/lib/auth'
import { getTrip, listExpenses, listSettlements } from '@/lib/data'
import { buildExpensesView } from '@/lib/expenses'
import { todayISO } from '@/lib/trips'
import { isUuid } from '@/lib/validation'
import { addSettlement, deleteSettlement } from '../../gastos/actions'

export default async function ExpensesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!isUuid(id)) notFound()
  const user = await requireUser(`/viagens/${id}/gastos`)

  const [trip, expenses, settlements] = await Promise.all([getTrip(id), listExpenses(id), listSettlements(id)])
  if (!trip) notFound()

  const view = buildExpensesView({
    tripId: trip.id,
    members: trip.trip_members,
    myId: user.id,
    expenses,
    settlements,
    today: todayISO(),
  })

  return (
    <ExpensesScreen
      view={view}
      actions={{
        addSettlement: addSettlement.bind(null, trip.id),
        deleteSettlement: deleteSettlement.bind(null, trip.id),
      }}
    />
  )
}
