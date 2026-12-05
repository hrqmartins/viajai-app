import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { BackBar } from '@/components/Bars'
import { PlaceLinkStep, PlacePreviewCard } from '@/components/screens/NewPlaceParts'
import { PlaceForm } from '@/components/screens/PlaceForm'
import { requireUser } from '@/lib/auth'
import { getTrip } from '@/lib/data'
import { fetchLinkPreview } from '@/lib/link-preview'
import { guessCategory } from '@/lib/places'
import { firstParam } from '@/lib/urls'
import { isUuid } from '@/lib/validation'
import { addPlace } from '../actions'

export const metadata: Metadata = { title: 'Novo lugar' }

export default async function NewPlacePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ link?: string | string[]; manual?: string | string[] }>
}) {
  const { id } = await params
  if (!isUuid(id)) notFound()
  const query = await searchParams
  const linkText = (firstParam(query.link) ?? '').trim().slice(0, 2000)
  const manual = firstParam(query.manual) === '1'

  const here = `/viagens/${id}/lugares/novo${linkText ? `?link=${encodeURIComponent(linkText)}` : manual ? '?manual=1' : ''}`
  await requireUser(here)
  const trip = await getTrip(id)
  if (!trip) notFound()

  const preview = linkText ? await fetchLinkPreview(linkText) : null
  const back = <BackBar href={`/viagens/${trip.id}/lugares`} label="Lugares" />

  if ((!linkText && !manual) || (linkText && !preview)) {
    return (
      <>
        {back}
        <main className="mx-auto max-w-xl px-5 pb-16">
          <h1 className="titulo-pagina mt-4">Novo lugar</h1>
          <p className="mt-1.5 text-[15px] text-nevoa">{trip.name}</p>
          <PlaceLinkStep
            tripId={trip.id}
            value={linkText}
            error={linkText ? 'Não achamos um link nesse texto. Copie o link do post ou do lugar e cole de novo.' : null}
          />
        </main>
      </>
    )
  }

  const name = preview?.title ?? ''
  return (
    <>
      {back}
      <main className="mx-auto max-w-xl px-5 pb-16">
        <h1 className="titulo-pagina mt-4">Novo lugar</h1>
        <p className="mt-1.5 text-[15px] text-nevoa">{trip.name}</p>
        {preview ? <PlacePreviewCard preview={preview} /> : null}
        {preview && !preview.title ? (
          <p className="mt-4 rounded-2xl bg-coral-claro px-4 py-3 text-[15px] leading-snug">
            {preview.source === 'instagram'
              ? 'O Instagram não deixou ler esse post.'
              : preview.source === 'tiktok'
                ? 'O TikTok não mostrou a legenda desse vídeo.'
                : 'Não deu para ler o nome nesse link.'}{' '}
            O link fica salvo; só falta você dizer o nome do lugar.
          </p>
        ) : null}
        <PlaceForm
          mode="create"
          action={addPlace.bind(null, trip.id)}
          defaults={{ name, category: guessCategory(name) ?? 'passeio', note: '' }}
          link={
            preview
              ? {
                  url: preview.url,
                  source: preview.source,
                  siteName: preview.siteName,
                  imageUrl: preview.imageUrl,
                  lat: preview.lat,
                  lng: preview.lng,
                }
              : null
          }
        />
      </main>
    </>
  )
}
