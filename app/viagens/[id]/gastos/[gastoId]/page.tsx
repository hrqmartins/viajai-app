import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ActionForm } from '@/components/ActionForm'
import { BackBar } from '@/components/Bars'
import { ConfirmSubmit } from '@/components/ConfirmSubmit'
import { ExpenseForm } from '@/components/screens/ExpenseForm'
import { requireUser } from '@/lib/auth'
import { getExpense, getTrip } from '@/lib/data'
import { expenseFormDefaults } from '@/lib/expenses'
import { memberToPerson, sortMembers } from '@/lib/trips'
import { buttonClass, cardClass } from '@/lib/ui'
import { isUuid } from '@/lib/validation'
import { deleteExpense, saveExpense } from '../actions'

export const metadata: Metadata = { title: 'Editar gasto' }

export default async function EditExpensePage({ params }: { params: Promise<{ id: string; gastoId: string }> }) {
  const { id, gastoId } = await params
  if (!isUuid(id) || !isUuid(gastoId)) notFound()
  const user = await requireUser(`/viagens/${id}/gastos/${gastoId}`)

  const [trip, expense] = await Promise.all([getTrip(id), getExpense(gastoId)])
  if (!trip || !expense || expense.trip_id !== trip.id) notFound()

  const back = `/viagens/${trip.id}/gastos`
  const memberIds = new Set(trip.trip_members.map((member) => member.user_id))
  const me = trip.trip_members.find((member) => member.user_id === user.id)
  const locked = [expense.paid_by, ...expense.expense_shares.map((share) => share.user_id)].some(
    (personId) => !memberIds.has(personId),
  )
  const allowed = expense.created_by === user.id || expense.paid_by === user.id || me?.role === 'organizador'

  if (locked || !allowed) {
    return (
      <>
        <BackBar href={back} label="Gastos" />
        <main className="mx-auto max-w-xl px-5 pb-16">
          <h1 className="titulo-pagina mt-4">{expense.description}</h1>
          <section className={`${cardClass} mt-6 p-5`}>
            <p className="text-[16px] leading-relaxed">
              {locked
                ? 'Esse gasto envolve quem saiu da viagem. Para o saldo dessa pessoa não mudar depois que ela saiu, ele não pode mais ser alterado.'
                : 'Só quem lançou, quem pagou ou quem organiza a viagem pode alterar esse gasto.'}
            </p>
            <Link href={back} className={buttonClass('dark', 'mt-5')}>
              Voltar para os gastos
            </Link>
          </section>
        </main>
      </>
    )
  }

  const people = sortMembers(trip.trip_members).map(memberToPerson)

  return (
    <>
      <BackBar href={back} label="Gastos" />
      <main className="mx-auto max-w-xl px-5 pb-16">
        <h1 className="titulo-pagina mt-4">Editar gasto</h1>
        <p className="mt-1.5 text-[15px] text-nevoa">{trip.name}</p>
        <ExpenseForm
          mode="edit"
          action={saveExpense.bind(null, trip.id, expense.id)}
          people={people}
          myId={user.id}
          defaults={expenseFormDefaults(expense)}
        />

        <section aria-labelledby="apagar" className={`${cardClass} mt-12 p-5`}>
          <h2 id="apagar" className="text-[17px] font-bold">
            Apagar gasto
          </h2>
          <p className="mt-1 text-[15px] leading-relaxed text-nevoa">
            Some da lista e os saldos de todo mundo são recalculados.
          </p>
          <ActionForm action={deleteExpense.bind(null, trip.id, expense.id)} className="mt-4">
            <ConfirmSubmit label="Apagar gasto" confirmLabel="Apagar de vez" pendingLabel="Apagando…" />
          </ActionForm>
        </section>
      </main>
    </>
  )
}
