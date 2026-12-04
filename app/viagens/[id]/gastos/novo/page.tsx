import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { BackBar } from '@/components/Bars'
import { ExpenseForm } from '@/components/screens/ExpenseForm'
import { requireUser } from '@/lib/auth'
import { getTrip } from '@/lib/data'
import { memberToPerson, sortMembers, todayISO } from '@/lib/trips'
import { isUuid } from '@/lib/validation'
import { saveExpense } from '../actions'

export const metadata: Metadata = { title: 'Novo gasto' }

export default async function NewExpensePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!isUuid(id)) notFound()
  const user = await requireUser(`/viagens/${id}/gastos/novo`)
  const trip = await getTrip(id)
  if (!trip) notFound()

  const people = sortMembers(trip.trip_members).map(memberToPerson)

  return (
    <>
      <BackBar href={`/viagens/${trip.id}/gastos`} label="Gastos" />
      <main className="mx-auto max-w-xl px-5 pb-16">
        <h1 className="titulo-pagina mt-4">Novo gasto</h1>
        <p className="mt-1.5 text-[15px] text-nevoa">{trip.name}</p>
        <ExpenseForm
          mode="create"
          action={saveExpense.bind(null, trip.id, null)}
          people={people}
          myId={user.id}
          defaults={{
            description: '',
            amount: '',
            category: 'comida',
            paid_by: user.id,
            spent_on: todayISO(),
            split_mode: 'igual',
            split: people.map((person) => person.id),
            shares: {},
          }}
        />
      </main>
    </>
  )
}
