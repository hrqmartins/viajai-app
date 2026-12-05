import Link from 'next/link'
import { coverStyle, type PassData } from '@/lib/trips'
import { buttonClass, cardClass } from '@/lib/ui'
import { prettyUrl } from '@/lib/urls'
import { BackBar } from '../Bars'
import { IconLink } from '../icons'

/** Escolher em qual viagem guardar o link que veio do "Compartilhar" do celular. */
export function ShareScreen({ link, choices }: { link: string | null; choices: PassData[] }) {
  return (
    <>
      <BackBar href="/viagens" label="Viagens" />
      <main className="mx-auto max-w-xl px-5 pb-16">
        <h1 className="titulo-pagina mt-4">Salvar em qual viagem?</h1>

        {!link ? (
          <section className={`${cardClass} mt-6 p-5`}>
            <p className="text-[16px] leading-relaxed">
              Não achamos um link no que você compartilhou. No Instagram ou no TikTok, use Compartilhar e escolha o
              Viajaí, ou copie o link e cole na aba Lugares da viagem.
            </p>
            <Link href="/viagens" className={buttonClass('dark', 'mt-5')}>
              Ir para as viagens
            </Link>
          </section>
        ) : (
          <>
            <p className="mt-4 flex items-center gap-2 rounded-2xl bg-turquesa-claro px-3.5 py-3">
              <IconLink className="h-4 w-4 shrink-0 text-turquesa-escuro" />
              <span className="min-w-0 flex-1 truncate font-mono text-[14px]" title={link}>
                {prettyUrl(link)}
              </span>
            </p>

            {choices.length === 0 ? (
              <section className={`${cardClass} mt-6 p-5`}>
                <p className="text-[16px] leading-relaxed">
                  Você ainda não tem nenhuma viagem. Crie uma e guarde o lugar nela.
                </p>
                <Link href="/viagens/nova" className={buttonClass('primary', 'mt-5')}>
                  Criar viagem
                </Link>
              </section>
            ) : (
              <ul className="mt-6 space-y-3">
                {choices.map((trip) => {
                  const cover = coverStyle(trip.cover)
                  return (
                    <li key={trip.id}>
                      <Link
                        href={`/viagens/${trip.id}/lugares/novo?link=${encodeURIComponent(link)}`}
                        className={`${cardClass} flex items-center gap-4 p-3 hover:border-oceano/40`}
                      >
                        <span
                          className="codigo grid h-16 w-20 shrink-0 place-items-center rounded-2xl text-[26px]"
                          style={{ backgroundColor: cover.bg, color: cover.fg }}
                        >
                          {trip.code}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[17px] font-bold">{trip.name}</span>
                          <span className="block truncate text-[14px] text-nevoa">
                            {trip.destination} · {trip.dateLabel}
                          </span>
                        </span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            )}
          </>
        )}
      </main>
    </>
  )
}
