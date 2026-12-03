import type { ReactNode } from 'react'
import Link from 'next/link'
import type { ActionState } from '@/lib/action-state'
import { origensDoConvite } from '@/lib/brand-svg'
import { destinationCode, firstName, formatDateRange, tripTiming } from '@/lib/trips'
import type { InvitePreview } from '@/lib/types'
import { buttonClass } from '@/lib/ui'
import { ActionForm } from '../ActionForm'
import { Logo, PinMark } from '../Logo'
import { Rotas } from '../Rotas'
import { SubmitButton } from '../SubmitButton'

function Shell({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-5 pb-12">
      <div className="pt-[max(env(safe-area-inset-top),18px)]">
        <Link href="/" className="-m-1.5 inline-block rounded-xl p-1.5" aria-label="Viajaí, início">
          <Logo height={28} />
        </Link>
      </div>
      {children}
    </main>
  )
}

function DeadEnd({ title, text, href, label }: { title: string; text: string; href: string; label: string }) {
  return (
    <Shell>
      <section className="mt-14">
        <PinMark size={56} pontilhado className="text-nevoa/60" />
        <h1 className="titulo-pagina mt-6">{title}</h1>
        <p className="mt-3 text-[17px] leading-relaxed text-nevoa">{text}</p>
        <Link href={href} className={buttonClass('ghost', 'mt-8')}>
          {label}
        </Link>
      </section>
    </Shell>
  )
}

export function InviteScreen({
  preview,
  token,
  today,
  signedIn,
  acceptAction,
}: {
  preview: InvitePreview | null
  token: string
  today: string
  signedIn: boolean
  acceptAction: (state: ActionState, formData: FormData) => Promise<ActionState>
}) {
  const homeHref = signedIn ? '/viagens' : '/'
  const homeLabel = signedIn ? 'Ir para suas viagens' : 'Conhecer o Viajaí'

  if (!preview) {
    return (
      <DeadEnd
        title="Convite não encontrado"
        text="Confira se o link foi copiado inteiro. Se continuar assim, peça um link novo para quem organiza a viagem."
        href={homeHref}
        label={homeLabel}
      />
    )
  }

  if (!preview.trip_id || !preview.trip_name || !preview.destination) {
    const reason =
      preview.status === 'expirado'
        ? 'O link venceu: cada convite vale por 7 dias.'
        : 'Quem organiza desativou esse link ou gerou um novo.'
    return (
      <DeadEnd
        title="Esse convite não vale mais"
        text={`${reason} Peça o link atualizado no grupo da viagem.`}
        href={homeHref}
        label={homeLabel}
      />
    )
  }

  const timing = tripTiming(preview.start_date, preview.end_date, today)
  const organizer = preview.organizer_name ? firstName(preview.organizer_name) : null
  const count = preview.member_count ?? 1
  const invitePath = `/convite/${token}`
  const code = destinationCode(preview.destination, preview.code)
  const dates = formatDateRange(preview.start_date, preview.end_date, today)

  return (
    <Shell>
      <section className="mt-10">
        <p className="text-[16px] font-bold text-turquesa-escuro">
          {organizer ? `${organizer} chamou você para viajar` : 'Chegou um convite de viagem'}
        </p>
        <h1 className="titulo-pagina mt-2">{preview.trip_name}</h1>
        <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[17px]">
          <span className="rounded-md bg-oceano px-1.5 py-0.5 font-display text-[14px] font-black tracking-wide text-papel">
            {code}
          </span>
          <span>{preview.destination}</span>
        </p>
        <p className="mt-1 text-[16px] text-nevoa">
          {dates}
          {timing.phase === 'antes' || timing.phase === 'durante' ? ` · ${timing.label.toLowerCase()}` : ''}
        </p>

        <Rotas
          origens={origensDoConvite(organizer, count)}
          rotulo={`${count === 1 ? 'Uma pessoa já está' : `${count} pessoas já estão`} na viagem. Falta você.`}
          className="mx-auto mt-8 max-w-[380px]"
        />

        {preview.is_member ? (
          <Link href={`/viagens/${preview.trip_id}`} className={buttonClass('primary', 'mt-8 w-full', 'lg')}>
            Abrir a viagem
          </Link>
        ) : signedIn ? (
          <ActionForm action={acceptAction} className="mt-8">
            <SubmitButton size="lg" className="w-full" pendingLabel="Entrando…">
              Entrar na viagem
            </SubmitButton>
          </ActionForm>
        ) : (
          <>
            <Link
              href={`/entrar?next=${encodeURIComponent(invitePath)}`}
              className={buttonClass('primary', 'mt-8 w-full', 'lg')}
            >
              Entrar na viagem
            </Link>
            <p className="mt-3 text-center text-[15px] text-nevoa">
              Com Google ou e-mail, direto no navegador.
            </p>
          </>
        )}
      </section>
    </Shell>
  )
}
