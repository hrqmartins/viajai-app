import { notFound } from 'next/navigation'
import { PeopleScreen, type MemberView } from '@/components/screens/PeopleScreen'
import { requireUser } from '@/lib/auth'
import { getActiveInvite, getTrip } from '@/lib/data'
import { requestOrigin } from '@/lib/origin'
import { memberToPerson, sortMembers } from '@/lib/trips'
import { firstParam } from '@/lib/urls'
import { isUuid } from '@/lib/validation'
import { createInvite, leaveTrip, removeMember, revokeInvite, setMemberRole } from './actions'

export default async function PeoplePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ nova?: string | string[] }>
}) {
  const { id } = await params
  if (!isUuid(id)) notFound()
  const user = await requireUser(`/viagens/${id}/pessoas`)

  const [trip, invite, origin, query] = await Promise.all([
    getTrip(id),
    getActiveInvite(id),
    requestOrigin(),
    searchParams,
  ])
  if (!trip) notFound()

  const members: MemberView[] = sortMembers(trip.trip_members).map((member) => ({
    person: memberToPerson(member),
    role: member.role,
    pixKey: member.profiles?.pix_key ?? null,
  }))

  const daysLeft = invite
    ? Math.max(1, Math.ceil((new Date(invite.expires_at).getTime() - Date.now()) / 86_400_000))
    : 0

  return (
    <PeopleScreen
      tripName={trip.name}
      members={members}
      myId={user.id}
      invite={invite ? { url: `${origin}/convite/${invite.token}`, daysLeft } : null}
      justCreated={firstParam(query.nova) === '1'}
      actions={{
        createInvite: createInvite.bind(null, trip.id),
        revokeInvite: revokeInvite.bind(null, trip.id),
        removeMember: removeMember.bind(null, trip.id),
        setRole: setMemberRole.bind(null, trip.id),
        leave: leaveTrip.bind(null, trip.id),
      }}
    />
  )
}
