import { coverStyle, type TripPhase } from '@/lib/trips'
import type { Person } from '@/lib/types'
import { AvatarStack } from './Avatar'

export type TripCardData = {
  code: string
  name: string
  destination: string
  dateLabel: string
  dateFrom?: string | null
  dateTo?: string | null
  timingLabel?: string | null
  phase?: TripPhase
  cover: number
  people?: Person[]
  peopleCount?: number
}

const PHASE_DOT: Record<TripPhase, string> = {
  antes: '#10A5A0',
  durante: '#FF6B45',
  depois: '#4E6B71',
  'sem-data': '#4E6B71',
}

/** Ida e volta ligadas por um trecho de rota: o desenho da viagem no cartão. */
function DateRoute({ from, to, label }: { from?: string | null; to?: string | null; label: string }) {
  if (!from || !to) return <p className="text-[15px] font-bold">{label}</p>
  return (
    <p className="flex min-w-0 items-center gap-2.5 text-[15px] font-bold">
      <span className="sr-only">{label}</span>
      <span aria-hidden="true" className="whitespace-nowrap">
        {from}
      </span>
      <span aria-hidden="true" className="relative h-3 min-w-10 flex-1">
        <span className="absolute inset-x-1.5 top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-current opacity-45" />
        <span className="absolute left-0 top-0 h-3 w-3 rounded-full border-[3px] border-current" />
        <span className="absolute right-0 top-0 h-3 w-3 rounded-full bg-current" />
      </span>
      <span aria-hidden="true" className="whitespace-nowrap">
        {to}
      </span>
    </p>
  )
}

/**
 * O cartão da viagem: cor escolhida pelo grupo, código do destino grande como
 * numa etiqueta de bagagem, nome, datas e quem vai.
 */
export function TripCard({
  data,
  size = 'md',
  className = '',
}: {
  data: TripCardData
  size?: 'md' | 'lg'
  className?: string
}) {
  const cover = coverStyle(data.cover)
  const large = size === 'lg'
  const count = data.peopleCount ?? data.people?.length ?? 0

  return (
    <article
      className={`relative overflow-hidden rounded-[26px] transition-colors duration-300 ${large ? 'p-6' : 'p-5'} ${className}`}
      style={{ backgroundColor: cover.bg, color: cover.fg }}
    >
      <div className="flex items-start justify-between gap-3">
        <p className={`codigo ${large ? 'text-[76px]' : 'text-[60px]'}`}>{data.code}</p>
        <div className="mt-0.5 flex flex-col items-end gap-2.5">
          {data.timingLabel ? (
            <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-papel px-3 py-1.5 text-[13px] font-bold leading-none text-abismo">
              <span
                aria-hidden="true"
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: PHASE_DOT[data.phase ?? 'sem-data'] }}
              />
              {data.timingLabel}
            </span>
          ) : null}
          {data.people && data.people.length > 0 ? (
            <AvatarStack people={data.people} total={count} max={3} size={28} ring={cover.bg} plain />
          ) : null}
        </div>
      </div>

      <h3
        className={`mt-5 line-clamp-2 break-words font-display font-bold leading-[1.1] tracking-[-0.012em] ${large ? 'text-[27px]' : 'text-[22px]'}`}
      >
        {data.name}
      </h3>
      <p className="mt-1 truncate text-[15px]">{data.destination}</p>

      <div className="mt-5">
        <DateRoute from={data.dateFrom} to={data.dateTo} label={data.dateLabel} />
      </div>
    </article>
  )
}
