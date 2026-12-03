import type { Metadata } from 'next'
import { BackBar } from '@/components/Bars'
import { TripForm } from '@/components/screens/TripForm'
import { requireUser } from '@/lib/auth'
import { todayISO } from '@/lib/trips'
import { createTrip } from '../actions'

export const metadata: Metadata = { title: 'Nova viagem' }

export default async function NewTripPage() {
  await requireUser('/viagens/nova')

  return (
    <>
      <BackBar href="/viagens" label="Viagens" />
      <main className="mx-auto max-w-xl px-5 pb-16">
        <h1 className="titulo-pagina mt-4">Nova viagem</h1>
        <TripForm mode="create" action={createTrip} today={todayISO()} />
      </main>
    </>
  )
}
