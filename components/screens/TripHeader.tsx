import Link from 'next/link'
import type { PassData } from '@/lib/trips'
import { BackBar } from '../Bars'
import { IconPencil } from '../icons'
import { TripCard } from '../TripCard'

export function TripHeader({ trip, canEdit }: { trip: PassData; canEdit: boolean }) {
  return (
    <header className="mx-auto max-w-xl">
      <BackBar
        href="/viagens"
        label="Viagens"
        action={
          canEdit ? (
            <Link
              href={`/viagens/${trip.id}/editar`}
              className="-mr-2 inline-flex h-11 items-center gap-1.5 rounded-full px-3 text-[15px] font-bold text-oceano hover:bg-papel"
            >
              <IconPencil className="h-4 w-4" />
              Editar
            </Link>
          ) : null
        }
      />
      <div className="px-5 pt-1">
        <TripCard data={trip} size="lg" />
      </div>
    </header>
  )
}
