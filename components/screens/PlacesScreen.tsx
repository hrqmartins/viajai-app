import type { ReactNode } from 'react'
import Link from 'next/link'
import { PLACE_CATEGORIES, type PlaceView, type PlacesView } from '@/lib/places'
import { buttonClass, cardClass, inputBase } from '@/lib/ui'
import { AvatarStack } from '../Avatar'
import { IconCalendar, IconExternal, IconPin, IconPlus } from '../icons'
import { PinMark } from '../Logo'
import { MapThumb } from '../MapThumb'
import { PlaceCategoryTile } from '../PlaceCategoryIcon'
import { VoteBar } from '../VoteBar'

type VoteAction = (formData: FormData) => Promise<void>

function categoryLabel(id: string): string {
  return PLACE_CATEGORIES.find((category) => category.id === id)?.label ?? 'Outro'
}

function joinNames(names: string[]): string {
  if (names.length <= 1) return names.join('')
  return `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}`
}

/** Caixa de colar o link: vai para a tela de novo lugar já com a prévia. */
function AddBox({ tripId, compact = false }: { tripId: string; compact?: boolean }) {
  return (
    <section aria-labelledby="adicionar-lugar" className={`${cardClass} p-4`}>
      <h2 id="adicionar-lugar" className="text-[17px] font-bold">
        {compact ? 'Achou mais um lugar?' : 'Achou um lugar legal?'}
      </h2>
      <p className="mt-0.5 text-[14px] leading-snug text-nevoa">
        Cole o link do Instagram, TikTok, Google Maps ou de qualquer site.
      </p>
      <form action={`/viagens/${tripId}/lugares/novo`} method="get" className="mt-3 flex gap-2">
        <label htmlFor="link-lugar" className="sr-only">
          Link do lugar
        </label>
        <input
          id="link-lugar"
          name="link"
          type="text"
          inputMode="url"
          enterKeyHint="go"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          required
          placeholder="Cole o link aqui"
          className={`${inputBase} min-w-0 flex-1 py-2.5 text-[16px]`}
        />
        <button type="submit" className={buttonClass('primary', 'shrink-0', 'md')}>
          Ver lugar
        </button>
      </form>
      <Link href={`/viagens/${tripId}/lugares/novo?manual=1`} className={buttonClass('link', 'mt-1')}>
        Sem link? Adicionar pelo nome
      </Link>
    </section>
  )
}

function Thumb({ place }: { place: PlaceView }) {
  const box = 'h-[104px] w-[104px] shrink-0 overflow-hidden rounded-2xl'
  if (place.photoUrl) {
    return (
      <span className={`relative block ${box}`}>
        <PlaceCategoryTile category={place.category} className="absolute inset-0" />
        {/* Foto guardada no Storage do Supabase (domínio de fora; <img> simples). */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={place.photoUrl}
          alt=""
          loading="lazy"
          decoding="async"
          className="relative h-full w-full object-cover"
        />
      </span>
    )
  }
  if (place.lat !== null && place.lng !== null) {
    return <MapThumb lat={place.lat} lng={place.lng} width={104} height={104} className={box} label={`Mapa de ${place.name}`} />
  }
  return <PlaceCategoryTile category={place.category} className={box} />
}

function PlaceCard({ place, tripId, voteAction }: { place: PlaceView; tripId: string; voteAction: VoteAction }) {
  const firstNames = place.boraPeople.map((person) => person.name.split(/\s+/)[0])
  return (
    <li className={`${cardClass} ${place.favorite ? 'border-turquesa ring-1 ring-turquesa' : ''}`}>
      <div className="flex gap-3 p-3">
        <Thumb place={place} />
        <div className="min-w-0 flex-1 py-0.5">
          {place.favorite ? (
            <p className="mb-1 inline-flex items-center gap-1 rounded-full bg-turquesa-claro py-0.5 pl-1.5 pr-2.5 text-[12px] font-bold text-turquesa-escuro">
              <PinMark size={14} />
              Favorito do grupo
            </p>
          ) : null}
          <h3 className="text-[17px] font-bold leading-snug">{place.name}</h3>
          <p className="mt-0.5 text-[13px] font-bold text-nevoa">
            {categoryLabel(place.category)}
            {place.sourceLabel ? ` · ${place.sourceLabel}` : ''}
          </p>
          {place.note ? <p className="mt-1 line-clamp-2 text-[14px] leading-snug">{place.note}</p> : null}
          <p className="mt-1 text-[13px] text-nevoa">{place.addedLine}</p>
          {place.scheduled ? (
            <Link
              href={`/viagens/${tripId}/roteiro?dia=${place.scheduled.day}`}
              className="mt-1.5 inline-flex min-h-8 items-center gap-1.5 rounded-full bg-espuma px-2.5 text-[13px] font-bold text-turquesa-escuro hover:bg-turquesa-claro"
            >
              <IconCalendar className="h-3.5 w-3.5" />
              <span aria-hidden="true">{place.scheduled.label} no roteiro</span>
              <span className="sr-only">
                No roteiro: {place.scheduled.label}, {place.scheduled.date}
              </span>
            </Link>
          ) : null}
        </div>
      </div>

      <div className="border-t border-linha px-3 pb-2 pt-3">
        <VoteBar
          placeId={place.id}
          placeName={place.name}
          myVote={place.myVote}
          counts={place.counts}
          action={voteAction}
        />
        {place.boraPeople.length > 0 ? (
          <div className="mt-2.5 flex items-center gap-2">
            <AvatarStack people={place.boraPeople} max={5} size={24} />
            <p className="min-w-0 text-[13px] leading-snug text-nevoa">
              {place.boraPeople.length > 3
                ? `${firstNames.slice(0, 2).join(', ')} e mais ${place.boraPeople.length - 2} topam`
                : `${joinNames(firstNames)} ${place.boraPeople.length === 1 ? 'topa' : 'topam'}`}
            </p>
          </div>
        ) : null}
        <div className="mt-1 flex flex-wrap items-center gap-x-5">
          {place.url ? (
            <a
              href={place.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-1.5 text-[14px] font-bold text-oceano"
            >
              <IconExternal className="h-4 w-4" />
              {place.sourceLabel && place.source !== 'site' ? `Abrir no ${place.sourceLabel}` : 'Abrir o site'}
            </a>
          ) : null}
          {place.source === 'maps' ? null : (
            <a
              href={place.mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-1.5 text-[14px] font-bold text-oceano"
            >
              <IconPin className="h-4 w-4" />
              Ver no mapa
            </a>
          )}
          {place.canEdit ? (
            <Link
              href={`/viagens/${tripId}/lugares/${place.id}`}
              className="inline-flex min-h-11 items-center text-[14px] font-bold text-nevoa"
            >
              Editar
            </Link>
          ) : null}
        </div>
      </div>
    </li>
  )
}

function Chip({ href, active, children }: { href: string; active: boolean; children: ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={`inline-flex h-10 shrink-0 items-center rounded-full border-[1.5px] px-3.5 text-[14px] font-bold transition-colors ${
        active ? 'border-oceano bg-oceano text-papel' : 'border-linha bg-papel text-oceano hover:border-oceano/40'
      }`}
    >
      {children}
    </Link>
  )
}

function Empty() {
  return (
    <section className="flex flex-col items-center px-4 pt-4 text-center">
      <span className="text-nevoa/60">
        <PinMark size={56} pontilhado />
      </span>
      <h1 className="titulo-secao mt-4">Nenhum lugar ainda</h1>
      <p className="mt-2 max-w-sm text-[15px] leading-relaxed text-nevoa">
        Aquele post do restaurante, o vídeo da praia, a cachoeira que alguém mandou no grupo: junte tudo aqui e cada
        um vota no que quer fazer.
      </p>
      <p className="mt-4 max-w-sm rounded-2xl bg-turquesa-claro px-4 py-3 text-left text-[14px] leading-snug">
        <strong>Dica para Android:</strong> instale o Viajaí na tela inicial. Depois, no Instagram ou no TikTok,
        toque em Compartilhar e escolha o Viajaí.
      </p>
    </section>
  )
}

export function PlacesScreen({ view, voteAction }: { view: PlacesView; voteAction: VoteAction }) {
  const base = `/viagens/${view.tripId}/lugares`
  const hasMaps = view.places.some((place) => !place.photoUrl && place.lat !== null)

  if (view.total === 0) {
    return (
      <div className="mt-7 space-y-8">
        <AddBox tripId={view.tripId} />
        <Empty />
      </div>
    )
  }

  return (
    <div className="mt-7 space-y-5">
      <div className="flex items-baseline justify-between gap-3">
        <h1 className="titulo-secao">
          Lugares <span className="font-sans text-[16px] font-normal text-nevoa">({view.total})</span>
        </h1>
        <Link href={`${base}/novo?manual=1`} className={buttonClass('link')}>
          <IconPlus className="h-4 w-4" />
          Novo lugar
        </Link>
      </div>

      <AddBox tripId={view.tripId} compact />

      <nav aria-label="Ordenar lugares" className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1">
        <Chip href={base} active={view.sort === 'votos' && view.filter === 'todos'}>
          Mais votados
        </Chip>
        <Chip href={`${base}?ordem=recentes`} active={view.sort === 'recentes' && view.filter === 'todos'}>
          Recentes
        </Chip>
        <Chip href={`${base}?filtro=sem-voto`} active={view.filter === 'sem-voto'}>
          Sem seu voto{view.missingMyVote > 0 ? ` · ${view.missingMyVote}` : ''}
        </Chip>
      </nav>

      {view.places.length === 0 ? (
        <p className={`${cardClass} p-5 text-[15px] leading-relaxed`}>
          Você já votou em todos os lugares. Quando alguém sugerir mais um, ele aparece aqui.
        </p>
      ) : (
        <ul className="space-y-3">
          {view.places.map((place) => (
            <PlaceCard key={place.id} place={place} tripId={view.tripId} voteAction={voteAction} />
          ))}
        </ul>
      )}

      {hasMaps ? <p className="text-[12px] text-nevoa">Mapas © colaboradores do OpenStreetMap.</p> : null}
    </div>
  )
}
