import type { Metadata } from 'next'
import { TripsScreen } from '@/components/screens/TripsScreen'
import { requireUser } from '@/lib/auth'
import { getProfile, listTrips } from '@/lib/data'
import { displayName, splitTrips, toPassData, todayISO } from '@/lib/trips'

export const metadata: Metadata = { title: 'Suas viagens' }

export default async function TripsPage() {
  const user = await requireUser('/viagens')
  const [trips, profile] = await Promise.all([listTrips(), getProfile(user.id)])

  const today = todayISO()
  const { upcoming, past } = splitTrips(trips.map((trip) => toPassData(trip, today)))
  const me = profile
    ? { id: profile.id, name: displayName(profile.display_name), avatarUrl: profile.avatar_url }
    : null

  return <TripsScreen me={me} upcoming={upcoming} past={past} />
}
