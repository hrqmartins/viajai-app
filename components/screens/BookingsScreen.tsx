import Link from 'next/link'
import { bookingKindLabel, type BookingView, type BookingsView, type ChecklistItemView } from '@/lib/bookings'
import { alertClass, buttonClass, cardClass, inputBase } from '@/lib/ui'
import { Avatar } from '../Avatar'
import { CopyButton } from '../CopyButton'
import { BookingKindIcon } from '../BookingKindIcon'
import { IconCheck, IconExternal, IconPlus, IconReceipt } from '../icons'
import { PinMark } from '../Logo'

type FormAction = (formData: FormData) => Promise<void>

export type ListActions = {
  addShared: FormAction
  addPersonal: FormAction
  setDone: FormAction
  claim: FormAction
  remove: FormAction
}

/** Reservas do grupo, a lista da viagem e a lista que só você vê. */
export function BookingsScreen({ view, actions, error }: { view: BookingsView; actions: ListActions; error: string | null }) {
  const upcoming = view.bookings.filter((booking) => !booking.past)
  const past = view.bookings.filter((booking) => booking.past)
  return (
    <>
      <section className="mt-7">
        <div className="flex items-center justify-between gap-3">
          <h1 className="titulo-secao">Reservas</h1>
          <Link href={`/viagens/${view.tripId}/reservas/nova`} className={buttonClass('primary', 'gap-1.5 px-4', 'sm')}>
            <IconPlus className="h-4 w-4" />
            Nova reserva
          </Link>
        </div>

        {view.bookings.length === 0 ? (
          <div className="mt-4 flex items-center gap-3 rounded-[22px] border border-dashed border-linha px-4 py-5">
            <span className="text-nevoa/60">
              <PinMark size={40} pontilhado />
            </span>
            <p className="text-[15px] leading-snug text-nevoa">
              Voo, hospedagem, carro e ingressos com código e horário, num lugar só para o grupo inteiro.
            </p>
          </div>
        ) : (
          <ul className="mt-4 space-y-3">
            {upcoming.map((booking) => (
              <BookingCard key={booking.id} booking={booking} tripId={view.tripId} />
            ))}
          </ul>
        )}
        {past.length > 0 ? (
          <>
            <h2 className="mt-6 text-[15px] font-bold text-nevoa">Já passaram</h2>
            <ul className="mt-2 space-y-3 opacity-75">
              {past.map((booking) => (
                <BookingCard key={booking.id} booking={booking} tripId={view.tripId} />
              ))}
            </ul>
          </>
        ) : null}
      </section>

      <section id="listas" className="mt-10 scroll-mt-6">
        {error ? (
          <p role="alert" className={`${alertClass.erro} mb-4`}>
            {error}
          </p>
        ) : null}
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="titulo-secao">Lista da viagem</h2>
          {view.tripList.length > 0 ? (
            <span className="text-[15px] font-bold text-nevoa">
              {view.tripListDone} de {view.tripList.length} {view.tripList.length === 1 ? 'pronto' : 'prontos'}
            </span>
          ) : null}
        </div>
        <p className="mt-1 text-[14px] text-nevoa">O que o grupo precisa levar ou resolver, e quem fica com cada coisa.</p>
        <ChecklistItems items={view.tripList} actions={actions} shared />
        <form action={actions.addShared} className={`${cardClass} mt-3 grid grid-cols-[minmax(0,1fr)_auto] gap-2 p-2`}>
          <label className="sr-only" htmlFor="novo-item">
            Item da lista da viagem
          </label>
          <input
            id="novo-item"
            name="body"
            required
            maxLength={140}
            placeholder="Ex.: caixa de som, protetor solar"
            className={`${inputBase} col-span-2 w-full border-transparent py-2.5 text-[16px]`}
          />
          <label className="sr-only" htmlFor="quem-leva">
            Quem leva
          </label>
          <select id="quem-leva" name="assignee" defaultValue="" className={`${inputBase} w-full py-2.5 text-[15px]`}>
            <option value="">Ninguém ainda</option>
            {view.people.map((person) => (
              <option key={person.id} value={person.id}>
                {person.name} leva
              </option>
            ))}
          </select>
          <button type="submit" className={buttonClass('dark', 'px-4', 'sm')}>
            Adicionar
          </button>
        </form>
      </section>

      <section className="mt-10">
        <h2 className="titulo-secao">Minha lista</h2>
        <p className="mt-1 text-[14px] text-nevoa">Só você vê. Documentos, remédios, o carregador que sempre fica para trás.</p>
        <ChecklistItems items={view.myList} actions={actions} shared={false} />
        <form action={actions.addPersonal} className={`${cardClass} mt-3 flex gap-2 p-2`}>
          <label className="sr-only" htmlFor="meu-item">
            Item da minha lista
          </label>
          <input
            id="meu-item"
            name="body"
            required
            maxLength={140}
            placeholder="Ex.: RG, carregador"
            className={`${inputBase} min-w-0 flex-1 border-transparent py-2.5 text-[16px]`}
          />
          <button type="submit" className={buttonClass('dark', 'px-4', 'sm')}>
            Adicionar
          </button>
        </form>
      </section>
    </>
  )
}

function BookingCard({ booking, tripId }: { booking: BookingView; tripId: string }) {
  return (
    <li className={`${cardClass} p-4`}>
      <div className="flex gap-3">
        <BookingKindIcon kind={booking.kind} />
        <div className="min-w-0 flex-1">
          <h3 className="text-[17px] font-bold leading-snug">{booking.title}</h3>
          <p className="text-[13px] font-bold text-nevoa">
            {bookingKindLabel(booking.kind)}
            {booking.nights ? ` · ${booking.nights}` : ''}
          </p>
          {booking.when ? <p className="mt-1 text-[15px]">{booking.when}</p> : null}
          {booking.location ? <p className="mt-0.5 text-[14px] text-nevoa">{booking.location}</p> : null}
        </div>
      </div>

      {booking.code ? (
        <div className="mt-3 flex items-center justify-between gap-2 rounded-2xl bg-espuma py-1 pl-4 pr-1">
          <p className="min-w-0">
            <span className="block text-[12px] font-bold text-nevoa">Código</span>
            <span className="block truncate font-mono text-[17px] font-bold tracking-wide">{booking.code}</span>
          </p>
          <CopyButton value={booking.code} compact />
        </div>
      ) : null}

      {booking.notes ? <p className="mt-3 whitespace-pre-line text-[14px] leading-snug">{booking.notes}</p> : null}

      {booking.fileName ? (
        <a
          href={`/viagens/${tripId}/reservas/${booking.id}/arquivo`}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 flex items-center gap-3 rounded-2xl border-[1.5px] border-linha px-3 py-2.5 hover:border-oceano/40"
        >
          <IconReceipt className="h-5 w-5 shrink-0 text-turquesa-escuro" />
          <span className="min-w-0 flex-1 truncate text-[15px] font-bold">{booking.fileName}</span>
          <span className="shrink-0 text-[14px] font-bold text-turquesa-escuro">Abrir</span>
        </a>
      ) : null}

      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4">
        <span className="text-[13px] text-nevoa">{booking.addedBy}</span>
        <span className="flex items-center gap-4">
          {booking.url ? (
            <a href={booking.url} target="_blank" rel="noopener noreferrer" className={buttonClass('link', 'gap-1.5')}>
              Abrir reserva
              <IconExternal className="h-4 w-4" />
            </a>
          ) : null}
          {booking.canEdit ? (
            <Link href={`/viagens/${tripId}/reservas/${booking.id}`} className={buttonClass('link')}>
              Editar
            </Link>
          ) : null}
        </span>
      </div>
    </li>
  )
}

function ChecklistItems({ items, actions, shared }: { items: ChecklistItemView[]; actions: ListActions; shared: boolean }) {
  if (items.length === 0) return null
  return (
    <ul className={`${cardClass} mt-3 divide-y divide-linha`}>
      {items.map((item) => (
        <li key={item.id} className="flex items-center gap-3 px-3 py-2">
          <form action={actions.setDone}>
            <input type="hidden" name="item_id" value={item.id} />
            <input type="hidden" name="done" value={item.done ? '0' : '1'} />
            <button
              type="submit"
              aria-label={item.done ? `Desmarcar ${item.body}` : `Marcar ${item.body} como pronto`}
              aria-pressed={item.done}
              className={`grid h-11 w-11 place-items-center rounded-full`}
            >
              <span
                className={`grid h-7 w-7 place-items-center rounded-lg border-2 ${
                  item.done ? 'border-turquesa-escuro bg-turquesa-escuro text-papel' : 'border-linha bg-papel'
                }`}
              >
                {item.done ? <IconCheck className="h-4 w-4" /> : null}
              </span>
            </button>
          </form>

          <div className="min-w-0 flex-1">
            <p className={`text-[16px] leading-snug ${item.done ? 'text-nevoa line-through decoration-2' : ''}`}>{item.body}</p>
            {shared && item.assignee ? (
              <p className="mt-0.5 flex items-center gap-1.5 text-[13px] text-nevoa">
                <Avatar person={item.assignee} size={18} />
                {item.mine ? 'Você leva' : `${item.assignee.name.split(/\s+/)[0]} leva`}
              </p>
            ) : null}
          </div>

          {shared && !item.assignee && !item.done ? (
            <form action={actions.claim}>
              <input type="hidden" name="item_id" value={item.id} />
              <input type="hidden" name="claim" value="1" />
              <button type="submit" className={buttonClass('ghost', 'h-9 whitespace-nowrap px-3 text-[14px]')}>
                Eu levo
              </button>
            </form>
          ) : null}
          {shared && item.canRelease ? (
            <form action={actions.claim}>
              <input type="hidden" name="item_id" value={item.id} />
              <input type="hidden" name="claim" value="0" />
              <button type="submit" className="min-h-11 px-1 text-[13px] font-bold text-nevoa underline underline-offset-4">
                Soltar
              </button>
            </form>
          ) : null}
          {item.canDelete ? (
            <form action={actions.remove}>
              <input type="hidden" name="item_id" value={item.id} />
              <button
                type="submit"
                aria-label={`Apagar ${item.body}`}
                className="grid h-11 w-9 place-items-center rounded-full text-nevoa hover:text-perigo"
              >
                <IconPlus className="h-4 w-4 rotate-45" />
              </button>
            </form>
          ) : null}
        </li>
      ))}
    </ul>
  )
}
