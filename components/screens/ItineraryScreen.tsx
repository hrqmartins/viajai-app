import Link from 'next/link'
import { routePoints, type Candidate, type ItineraryDay, type ItineraryView, type Stop } from '@/lib/itinerary'
import { PLACE_CATEGORIES } from '@/lib/places'
import { alertClass, buttonClass, cardClass, inputBase } from '@/lib/ui'
import { IconChevronDown, IconExternal } from '../icons'
import { PinMark } from '../Logo'
import { PlaceCategoryIcon } from '../PlaceCategoryIcon'
import { RouteMap } from '../RouteMap'
import { ScrollToCurrent } from '../ScrollToCurrent'

type ScheduleAction = (formData: FormData) => Promise<void>

function categoryLabel(id: string): string {
  return PLACE_CATEGORIES.find((category) => category.id === id)?.label ?? 'Outro'
}

/** Roteiro: um dia por vez, com a rota no mapa e os lugares do grupo para encaixar. */
export function ItineraryScreen({
  view,
  action,
  error,
}: {
  view: ItineraryView
  action: ScheduleAction
  error: string | null
}) {
  const { selected } = view
  return (
    <section className="mt-7">
      <div className="flex items-baseline justify-between gap-3">
        <h1 className="titulo-secao">Roteiro</h1>
        <span className="text-[15px] font-bold text-nevoa">
          {view.days.length} {view.days.length === 1 ? 'dia' : 'dias'}
        </span>
      </div>
      <p className="mt-1.5 text-[15px] text-nevoa">
        {view.totalPlaces === 0
          ? 'Os lugares que o grupo sugerir entram nos dias.'
          : `${view.scheduledCount} de ${view.totalPlaces} ${view.totalPlaces === 1 ? 'lugar tem' : 'lugares têm'} dia marcado.`}
      </p>

      <DayPicker days={view.days} selected={selected.date} tripId={view.tripId} />

      {error ? (
        <p role="alert" className={`${alertClass.erro} mt-4`}>
          {error}
        </p>
      ) : null}

      <DayCard day={selected} days={view.days} action={action} />

      <Candidates view={view} action={action} />
    </section>
  )
}

function DayPicker({ days, selected, tripId }: { days: ItineraryDay[]; selected: string; tripId: string }) {
  if (days.length === 1) return null
  return (
    <ScrollToCurrent label="Dias da viagem" className="relative -mx-5 mt-4 overflow-x-auto px-5 pb-1">
      <ol className="flex gap-2">
        {days.map((day) => {
          const active = day.date === selected
          return (
            <li key={day.date}>
              <Link
                href={`/viagens/${tripId}/roteiro?dia=${day.date}`}
                aria-current={active ? 'page' : undefined}
                className={`flex w-[62px] flex-col items-center rounded-2xl border-[1.5px] py-2 transition-colors ${
                  active ? 'border-oceano bg-oceano text-papel' : 'border-linha bg-papel text-oceano hover:border-oceano/40'
                }`}
              >
                <span className={`text-[12px] font-bold ${active ? 'text-papel/80' : 'text-nevoa'}`}>{day.weekday}</span>
                <span className="font-display text-[20px] font-bold leading-tight">{day.dayOfMonth}</span>
                <span
                  aria-label={`${day.stops.length} ${day.stops.length === 1 ? 'parada' : 'paradas'}`}
                  className={`mt-1 h-1.5 w-1.5 rounded-full ${day.stops.length > 0 ? 'bg-coral' : 'bg-transparent'}`}
                />
              </Link>
            </li>
          )
        })}
      </ol>
    </ScrollToCurrent>
  )
}

function DayCard({ day, days, action }: { day: ItineraryDay; days: ItineraryDay[]; action: ScheduleAction }) {
  const points = routePoints(day)
  return (
    <article className={`${cardClass} mt-4 overflow-hidden`}>
      <header className="flex items-baseline justify-between gap-3 px-4 pb-3 pt-4">
        <h2 className="flex flex-wrap items-baseline gap-x-2">
          <span className="font-display text-[22px] font-bold">Dia {day.index}</span>
          <span className="text-[15px] text-nevoa">{day.label}</span>
        </h2>
        <span className="shrink-0 text-[14px] font-bold text-nevoa">
          {day.stops.length === 0 ? 'livre' : `${day.stops.length} ${day.stops.length === 1 ? 'parada' : 'paradas'}`}
        </span>
      </header>

      {points.length > 0 ? (
        <RouteMap points={points} label={`Mapa do dia ${day.index} com ${points.length} ${points.length === 1 ? 'parada' : 'paradas'}`} />
      ) : null}

      {day.stops.length === 0 ? (
        <div className="flex items-center gap-3 border-t border-linha px-4 py-4">
          <span className="text-nevoa/60">
            <PinMark size={34} pontilhado />
          </span>
          <p className="text-[15px] leading-snug text-nevoa">Nada marcado neste dia. Escolha abaixo entre os lugares do grupo.</p>
        </div>
      ) : (
        <ol className="border-t border-linha">
          {day.stops.map((stop) => (
            <StopRow key={stop.id} stop={stop} day={day} days={days} action={action} />
          ))}
        </ol>
      )}

      {day.routeUrl ? (
        <div className="border-t border-linha px-4 py-3">
          <a href={day.routeUrl} target="_blank" rel="noopener noreferrer" className={buttonClass('link', 'gap-1.5')}>
            Abrir a rota no Google Maps
            <IconExternal className="h-4 w-4" />
          </a>
        </div>
      ) : null}
    </article>
  )
}

function StopRow({ stop, day, days, action }: { stop: Stop; day: ItineraryDay; days: ItineraryDay[]; action: ScheduleAction }) {
  return (
    <li className="border-b border-linha last:border-b-0">
      <details className="group">
        <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
          {stop.number !== null ? (
            <span
              aria-label={`Parada ${stop.number} no mapa`}
              className="grid h-8 w-8 shrink-0 place-items-center rounded-full border-[2.5px] border-papel bg-coral text-[14px] font-bold text-abismo shadow-[0_0_0_1px_rgba(12,59,69,0.12)]"
            >
              {stop.number}
            </span>
          ) : (
            <PlaceCategoryIcon category={stop.category} size={32} />
          )}
          <span className="min-w-0 flex-1">
            <span className="line-clamp-2 text-[16px] font-bold leading-snug">{stop.name}</span>
            <span className="mt-0.5 block text-[13px] text-nevoa">
              {stop.time ? <span className="font-mono text-[14px] font-bold text-turquesa-escuro">{stop.time} </span> : null}
              {categoryLabel(stop.category)}
              {stop.nextDistance ? ` · ${stop.nextDistance}` : ''}
            </span>
          </span>
          <span className="flex shrink-0 items-center gap-1 text-[14px] font-bold text-turquesa-escuro">
            Ajustar
            <IconChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
          </span>
        </summary>

        <div className="mx-4 mb-4 rounded-2xl bg-espuma p-3">
          <form action={action} className="grid grid-cols-2 gap-2">
            <input type="hidden" name="place_id" value={stop.id} />
            <input type="hidden" name="back" value={day.date} />
            <label className="text-[13px] font-bold text-oceano">
              Dia
              <select name="day" defaultValue={day.date} className={`${inputBase} mt-1 w-full py-2.5 text-[16px]`}>
                {days.map((option) => (
                  <option key={option.date} value={option.date}>
                    Dia {option.index} · {option.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-[13px] font-bold text-oceano">
              Horário
              <input
                type="time"
                name="time"
                step={300}
                defaultValue={stop.time ?? ''}
                className={`${inputBase} mt-1 w-full py-2.5 text-[16px]`}
              />
            </label>
            <button type="submit" className={buttonClass('dark', 'col-span-2', 'sm')}>
              Salvar
            </button>
          </form>
          <div className="mt-1 flex flex-wrap items-center justify-between gap-x-4">
            <form action={action}>
              <input type="hidden" name="place_id" value={stop.id} />
              <input type="hidden" name="day" value="" />
              <input type="hidden" name="back" value={day.date} />
              <button type="submit" className={buttonClass('link')}>
                Tirar do roteiro
              </button>
            </form>
            <a href={stop.mapsUrl} target="_blank" rel="noopener noreferrer" className={buttonClass('link', 'gap-1.5')}>
              Ver no mapa
              <IconExternal className="h-4 w-4" />
            </a>
          </div>
        </div>
      </details>
    </li>
  )
}

function Candidates({ view, action }: { view: ItineraryView; action: ScheduleAction }) {
  const { selected } = view
  if (view.totalPlaces === 0) {
    return (
      <section className="mt-8 text-center">
        <h2 className="titulo-secao">Nenhum lugar ainda</h2>
        <p className="mx-auto mt-2 max-w-sm text-[15px] leading-relaxed text-nevoa">
          Sugira lugares na aba Lugares. Os mais votados aparecem aqui para entrar nos dias.
        </p>
        <Link href={`/viagens/${view.tripId}/lugares/novo`} className={buttonClass('primary', 'mt-5')}>
          Sugerir um lugar
        </Link>
      </section>
    )
  }
  if (view.candidates.length === 0) {
    return (
      <p className="mt-6 text-center text-[15px] text-nevoa">Todos os lugares do grupo já estão no roteiro.</p>
    )
  }
  return (
    <section className="mt-8">
      <h2 className="titulo-secao">Para encaixar no Dia {selected.index}</h2>
      <p className="mt-1 text-[14px] text-nevoa">Os mais votados primeiro.</p>
      <ul className="mt-3 space-y-2">
        {view.candidates.map((candidate) => (
          <CandidateRow key={candidate.id} candidate={candidate} day={selected} action={action} />
        ))}
      </ul>
    </section>
  )
}

function votesLine(candidate: Candidate): string {
  const parts: string[] = []
  if (candidate.bora > 0) parts.push(`${candidate.bora} bora`)
  if (candidate.talvez > 0) parts.push(`${candidate.talvez} talvez`)
  return parts.length > 0 ? parts.join(' · ') : 'Sem votos ainda'
}

function CandidateRow({ candidate, day, action }: { candidate: Candidate; day: ItineraryDay; action: ScheduleAction }) {
  return (
    <li className={`${cardClass} flex items-center gap-3 p-2.5 pl-3`}>
      {candidate.photoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={candidate.photoUrl} alt="" className="h-11 w-11 shrink-0 rounded-xl bg-espuma object-cover" />
      ) : (
        <PlaceCategoryIcon category={candidate.category} size={44} className="rounded-xl" />
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-[16px] font-bold">{candidate.name}</p>
        <p className="text-[13px] text-nevoa">
          {candidate.staleDay ? `Estava em ${candidate.staleDay}, fora das datas` : votesLine(candidate)}
        </p>
      </div>
      <form action={action}>
        <input type="hidden" name="place_id" value={candidate.id} />
        <input type="hidden" name="day" value={day.date} />
        <input type="hidden" name="back" value={day.date} />
        <button type="submit" className={buttonClass('ghost', 'whitespace-nowrap px-3.5')} aria-label={`Pôr ${candidate.name} no dia ${day.index}`}>
          + Dia {day.index}
        </button>
      </form>
    </li>
  )
}
