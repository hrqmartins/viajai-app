'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { IconCalendar, IconPin, IconTicket, IconUsers, IconWallet } from './icons'

const TABS = [
  { slug: 'lugares', label: 'Lugares', Icon: IconPin },
  { slug: 'roteiro', label: 'Roteiro', Icon: IconCalendar },
  { slug: 'gastos', label: 'Gastos', Icon: IconWallet },
  { slug: 'reservas', label: 'Reservas', Icon: IconTicket },
  { slug: 'pessoas', label: 'Pessoas', Icon: IconUsers },
] as const

export function BottomNav({ tripId }: { tripId: string }) {
  const pathname = usePathname()

  return (
    <nav
      aria-label="Seções da viagem"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-linha bg-papel pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="mx-auto grid max-w-xl grid-cols-5 px-1">
        {TABS.map(({ slug, label, Icon }) => {
          const href = `/viagens/${tripId}/${slug}`
          const active = pathname === href || pathname.startsWith(`${href}/`)
          return (
            <li key={slug}>
              <Link
                href={href}
                aria-current={active ? 'page' : undefined}
                className={`flex h-16 flex-col items-center justify-center gap-1 text-[12px] font-bold ${
                  active ? 'text-oceano' : 'text-nevoa'
                }`}
              >
                <span
                  className={`grid h-8 w-14 place-items-center rounded-full transition-colors ${
                    active ? 'bg-turquesa-claro text-turquesa-escuro' : ''
                  }`}
                >
                  <Icon className="h-[22px] w-[22px]" />
                </span>
                {label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
