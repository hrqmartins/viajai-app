import type { ReactNode } from 'react'
import Link from 'next/link'
import { tripDays, weekdayDate } from '@/lib/trips'
import type { Person } from '@/lib/types'
import { buttonClass, cardClass } from '@/lib/ui'
import { Avatar } from '../Avatar'
import { IconCheck, IconPin, IconTicket } from '../icons'
import { PinMark } from '../Logo'

function capitalizeFirst(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** Aba que ainda vai ganhar sua fase: explica o que vem e por quê. */
export function ComingSoon({
  icon,
  title,
  text,
  items,
}: {
  icon: ReactNode
  title: string
  text: string
  items: string[]
}) {
  return (
    <section className={`${cardClass} mt-6 p-5`}>
      <div className="flex items-center gap-3">
        <span className="grid h-11 w-11 place-items-center rounded-full bg-turquesa-claro text-turquesa-escuro">
          {icon}
        </span>
        <h1 className="titulo-secao">{title}</h1>
      </div>
      <p className="mt-4 text-[16px] leading-relaxed">{text}</p>
      <ul className="mt-4 space-y-2.5">
        {items.map((item) => (
          <li key={item} className="flex gap-3 text-[15px] leading-snug">
            <span aria-hidden="true" className="mt-[6px] h-2 w-2 shrink-0 rounded-full bg-coral" />
            {item}
          </li>
        ))}
      </ul>
      <p className="mt-5 border-t border-linha pt-4 text-[14px] font-bold text-nevoa">
        Essa parte chega na próxima versão do Viajaí.
      </p>
    </section>
  )
}

export function PlacesPreview() {
  return (
    <ComingSoon
      icon={<IconPin className="h-5 w-5" />}
      title="Lugares do grupo"
      text="Aqui o grupo junta as ideias de passeio, comida e praia, com foto, e vota no que entra na viagem."
      items={[
        'Cole um link do Instagram, TikTok, Google Maps ou de um site',
        'O lugar aparece com nome, foto e pino no mapa',
        'Cada pessoa vota: Bora, Talvez ou Não',
      ]}
    />
  )
}

export function BookingsPreview() {
  return (
    <ComingSoon
      icon={<IconTicket className="h-5 w-5" />}
      title="Reservas e checklist"
      text="Passagens, hospedagem e ingressos num lugar só, com o PDF anexado, e a lista do que cada um leva."
      items={[
        'Voo, hospedagem, carro e ingresso com código e horário',
        'Lista da viagem com responsável por item',
        'Lista pessoal que só você vê',
      ]}
    />
  )
}

export function ItineraryPreview({
  startDate,
  endDate,
  tripId,
  canEdit,
}: {
  startDate: string | null
  endDate: string | null
  tripId: string
  canEdit: boolean
}) {
  if (!startDate) {
    return (
      <section className={`${cardClass} mt-6 p-5`}>
        <h1 className="titulo-secao">Roteiro</h1>
        <p className="mt-2 text-[16px] leading-relaxed">
          O roteiro é montado dia a dia a partir das datas da viagem, que ainda não foram definidas.
        </p>
        {canEdit ? (
          <Link href={`/viagens/${tripId}/editar`} className={buttonClass('primary', 'mt-5')}>
            Definir datas
          </Link>
        ) : (
          <p className="mt-3 text-[14px] text-nevoa">Quem organiza a viagem define as datas.</p>
        )}
      </section>
    )
  }

  const days = tripDays(startDate, endDate)
  return (
    <section className="mt-7">
      <div className="flex items-baseline justify-between gap-3">
        <h1 className="titulo-secao">Roteiro</h1>
        <span className="text-[15px] font-bold text-nevoa">
          {days.length} {days.length === 1 ? 'dia' : 'dias'}
        </span>
      </div>
      <p className="mt-1.5 text-[15px] text-nevoa">Os lugares que o grupo escolher entram nos dias.</p>

      {/* Os dias como paradas de uma rota; o último é o pino. */}
      <ol className="mt-5">
        {days.map((day, index) => {
          const last = index === days.length - 1
          return (
            <li key={day} className="relative grid grid-cols-[30px_minmax(0,1fr)] gap-x-3 pb-3 last:pb-0">
              {last ? null : (
                <span
                  aria-hidden="true"
                  className="absolute -bottom-1 left-[13.5px] top-7 w-[3px] rounded-full bg-turquesa/50"
                />
              )}
              <span aria-hidden="true" className="relative grid h-7 w-[30px] place-items-center pt-1">
                {last ? (
                  <PinMark size={26} />
                ) : (
                  <span className="h-3.5 w-3.5 rounded-full border-[3px] border-turquesa bg-espuma" />
                )}
              </span>
              <div className={`${cardClass} min-w-0 px-4 py-3`}>
                <p className="flex flex-wrap items-baseline gap-x-2">
                  <span className="font-display text-[18px] font-bold">Dia {index + 1}</span>
                  <span className="text-[15px] text-nevoa">{capitalizeFirst(weekdayDate(day))}</span>
                </p>
                <p className="mt-0.5 text-[14px] text-nevoa">Nada marcado ainda</p>
              </div>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

export function ExpensesPreview({
  people,
  pixByPerson,
  myId,
}: {
  people: Person[]
  pixByPerson: Record<string, boolean>
  myId: string
}) {
  const withPix = people.filter((person) => pixByPerson[person.id]).length
  const iMissPix = !pixByPerson[myId]

  return (
    <section className="mt-6 space-y-4">
      <div className={`${cardClass} p-5`}>
        <h1 className="titulo-secao">Gastos e Pix</h1>
        <p className="mt-2 text-[16px] leading-relaxed">
          Quem pagou o quê, quanto cada um deve e o Pix com o valor certo para acertar no fim. Essa parte
          chega na próxima versão.
        </p>
        <p className="mt-4 text-[16px] font-bold">
          {withPix} de {people.length} {people.length === 1 ? 'pessoa já cadastrou' : 'pessoas já cadastraram'}{' '}
          a chave Pix
        </p>
        {iMissPix ? (
          <Link href="/perfil" className={buttonClass('primary', 'mt-4')}>
            Cadastrar minha chave Pix
          </Link>
        ) : null}
      </div>

      <ul className={`${cardClass} divide-y divide-linha`}>
        {people.map((person) => (
          <li key={person.id} className="flex items-center gap-3 px-4 py-3">
            <Avatar person={person} size={36} />
            <span className="min-w-0 flex-1 truncate text-[16px]">
              {person.name}
              {person.id === myId ? <span className="text-nevoa"> (você)</span> : null}
            </span>
            {pixByPerson[person.id] ? (
              <span className="inline-flex items-center gap-1 text-[14px] font-bold text-ok">
                <IconCheck className="h-4 w-4" />
                Pix cadastrado
              </span>
            ) : (
              <span className="text-[14px] text-nevoa">Sem Pix</span>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
