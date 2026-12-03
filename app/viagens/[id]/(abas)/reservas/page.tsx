import { notFound } from 'next/navigation'
import { BookingsPreview } from '@/components/screens/TabPreviews'
import { getTrip } from '@/lib/data'
import { isUuid } from '@/lib/validation'

export default async function BookingsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!isUuid(id) || !(await getTrip(id))) notFound()
  return <BookingsPreview />
}
