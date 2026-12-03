import type { ReactNode } from 'react'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { BottomNav } from '@/components/BottomNav'
import { TripHeader } from '@/components/screens/TripHeader'
import { requireUser } from '@/lib/auth'
import { getTrip } from '@/lib/data'
import { toPassData, todayISO } from '@/lib/trips'
import { isUuid } from '@/lib/validation'

type Params = Promise<{ id: string }>

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params
  if (!isUuid(id)) return { title: 'Viagem' }
  const trip = await getTrip(id)
  return { title: trip?.name ?? 'Viagem' }
}

export default async function TripLayout({ children, params }: { children: ReactNode; params: Params }) {
  const { id } = await params
  if (!isUuid(id)) notFound()

  const user = await requireUser(`/viagens/${id}`)
  const trip = await getTrip(id)
  if (!trip) notFound()

  const me = trip.trip_members.find((member) => member.user_id === user.id)
  const canEdit = me?.role === 'organizador'

  return (
    <div className="min-h-dvh pb-[calc(6rem+env(safe-area-inset-bottom))]">
      <TripHeader trip={toPassData(trip, todayISO())} canEdit={canEdit} />
      <main className="mx-auto max-w-xl px-5">{children}</main>
      <BottomNav tripId={trip.id} />
    </div>
  )
}
