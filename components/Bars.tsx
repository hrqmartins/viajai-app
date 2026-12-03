import type { ReactNode } from 'react'
import Link from 'next/link'
import type { Person } from '@/lib/types'
import { Avatar } from './Avatar'
import { IconChevronLeft } from './icons'
import { Logo } from './Logo'

/** Topo das telas principais: marca à esquerda, foto do perfil à direita. */
export function TopBar({ me }: { me?: Person | null }) {
  return (
    <header className="mx-auto flex max-w-xl items-center justify-between px-5 pb-2 pt-[max(env(safe-area-inset-top),18px)]">
      <Link href="/viagens" aria-label="Viajaí, suas viagens" className="-m-1.5 rounded-xl p-1.5">
        <Logo height={27} />
      </Link>
      {me ? (
        <Link href="/perfil" aria-label="Seu perfil" className="rounded-full">
          <Avatar person={me} size={40} />
        </Link>
      ) : null}
    </header>
  )
}

/** Topo das telas internas: botão de voltar e, opcionalmente, uma ação à direita. */
export function BackBar({
  href,
  label,
  action,
}: {
  href: string
  label: string
  action?: ReactNode
}) {
  return (
    <div className="mx-auto flex max-w-xl items-center justify-between px-5 pt-[max(env(safe-area-inset-top),8px)]">
      <Link
        href={href}
        className="-ml-2 inline-flex h-11 items-center gap-1 rounded-full pl-1 pr-3 text-[16px] font-bold text-oceano"
      >
        <IconChevronLeft className="h-5 w-5" />
        {label}
      </Link>
      {action}
    </div>
  )
}
