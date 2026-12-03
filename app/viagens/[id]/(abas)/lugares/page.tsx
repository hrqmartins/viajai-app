import { notFound } from 'next/navigation'
import { PlacesPreview } from '@/components/screens/TabPreviews'
import { getTrip } from '@/lib/data'
import { isUuid } from '@/lib/validation'

export default async function PlacesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!isUuid(id) || !(await getTrip(id))) notFound()
  return <PlacesPreview />
}
