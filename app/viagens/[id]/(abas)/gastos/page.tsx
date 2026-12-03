import { notFound } from 'next/navigation'
import { ExpensesPreview } from '@/components/screens/TabPreviews'
import { requireUser } from '@/lib/auth'
import { getTrip } from '@/lib/data'
import { memberToPerson, sortMembers } from '@/lib/trips'
import { isUuid } from '@/lib/validation'

export default async function ExpensesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!isUuid(id)) notFound()
  const user = await requireUser(`/viagens/${id}/gastos`)
  const trip = await getTrip(id)
  if (!trip) notFound()

  const members = sortMembers(trip.trip_members)
  const pixByPerson: Record<string, boolean> = {}
  for (const member of members) pixByPerson[member.user_id] = Boolean(member.profiles?.pix_key)

  return (
    <ExpensesPreview people={members.map(memberToPerson)} pixByPerson={pixByPerson} myId={user.id} />
  )
}
