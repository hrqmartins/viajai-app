import Link from 'next/link'
import type { PassData } from '@/lib/trips'
import type { Person } from '@/lib/types'
import { buttonClass } from '@/lib/ui'
import { TopBar } from '../Bars'
import { IconPlus } from '../icons'
import { PinMark } from '../Logo'
import { TripCard } from '../TripCard'

function TripList({ trips }: { trips: PassData[] }) {
  return (
    <ul className="space-y-3.5">
      {trips.map((trip) => (
        <li key={trip.id}>
          <Link
            href={`/viagens/${trip.id}`}
            className="block rounded-[26px] transition-transform active:scale-[0.99]"
            aria-label={`${trip.name}, ${trip.destination}, ${trip.dateLabel}`}
          >
            <TripCard data={trip} />
          </Link>
        </li>
      ))}
    </ul>
  )
}

function EmptyTrips() {
  return (
    <div className="mt-8 rounded-[26px] border-2 border-dashed border-linha px-6 pb-9 pt-10 text-center">
      <PinMark size={64} pontilhado className="mx-auto text-turquesa" />
      <p className="titulo-secao mt-6">Nenhuma viagem por aqui ainda</p>
      <p className="mx-auto mt-2 max-w-[30ch] text-[16px] leading-relaxed text-nevoa">
        Crie a primeira e mande o link no grupo da família ou dos amigos.
      </p>
      <Link href="/viagens/nova" className={buttonClass('primary', 'mt-7')}>
        <IconPlus className="h-5 w-5" />
        Criar viagem
      </Link>
    </div>
  )
}

export function TripsScreen({
  me,
  upcoming,
  past,
}: {
  me: Person | null
  upcoming: PassData[]
  past: PassData[]
}) {
  const empty = upcoming.length === 0 && past.length === 0

  return (
    <>
      <TopBar me={me} />
      <main className="mx-auto max-w-xl px-5 pb-[calc(7rem+env(safe-area-inset-bottom))]">
        <h1 className="titulo-pagina mt-6">Suas viagens</h1>

        {empty ? <EmptyTrips /> : null}

        {upcoming.length > 0 ? (
          <section aria-labelledby="proximas" className="mt-6">
            <h2 id="proximas" className="mb-3 text-[15px] font-bold text-nevoa">
              Próximas
            </h2>
            <TripList trips={upcoming} />
          </section>
        ) : null}

        {past.length > 0 ? (
          <section aria-labelledby="passadas" className="mt-10">
            <h2 id="passadas" className="mb-3 text-[15px] font-bold text-nevoa">
              Já aconteceram
            </h2>
            <TripList trips={past} />
          </section>
        ) : null}
      </main>

      {!empty ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 pb-[calc(1.1rem+env(safe-area-inset-bottom))]">
          <div className="mx-auto flex max-w-xl justify-end px-5">
            <Link
              href="/viagens/nova"
              className={buttonClass('primary', 'pointer-events-auto shadow-[0_12px_26px_rgb(7_42_49/0.24)]', 'lg')}
            >
              <IconPlus className="h-5 w-5" />
              Nova viagem
            </Link>
          </div>
        </div>
      ) : null}
    </>
  )
}
