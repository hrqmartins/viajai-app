import { redirect } from 'next/navigation'
import { Landing } from '@/components/screens/Landing'
import { getSessionUser } from '@/lib/auth'

export default async function HomePage() {
  if (await getSessionUser()) redirect('/viagens')
  return <Landing />
}
