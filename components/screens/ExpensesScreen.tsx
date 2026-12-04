import type { CSSProperties } from 'react'
import Link from 'next/link'
import type { ActionState } from '@/lib/action-state'
import type { Balance, ExpenseItemView, ExpensesView, SettlementView, TransferView } from '@/lib/expenses'
import { formatAmount, formatBRL } from '@/lib/money'
import { firstName } from '@/lib/trips'
import { buttonClass, cardClass } from '@/lib/ui'
import { ActionForm } from '../ActionForm'
import { Avatar } from '../Avatar'
import { CategoryIcon } from '../CategoryIcon'
import { ConfirmSubmit } from '../ConfirmSubmit'
import { CopyButton } from '../CopyButton'
import { IconCheck, IconChevronDown, IconPlus, IconReceipt } from '../icons'
import { SubmitButton } from '../SubmitButton'

type Action = (state: ActionState, formData: FormData) => Promise<ActionState>

export type ExpensesActions = {
  addSettlement: Action
  deleteSettlement: Action
}

function names(view: ExpensesView) {
  const full = (id: string) => view.people[id]?.person.name ?? 'Ex-participante'
  const short = (id: string, capital = true) =>
    id === view.myId ? (capital ? 'Você' : 'você') : firstName(full(id))
  const person = (id: string) => view.people[id]?.person ?? { id, name: 'Ex-participante' }
  return { full, short, person }
}

/** Valor grande no estilo de recibo: centavos menores que os reais. */
function BigMoney({ cents }: { cents: number }) {
  const [reais, centavos] = formatAmount(cents).split(',')
  return (
    <span className="block font-display font-extrabold tracking-[-0.02em] tabular-nums">
      <span className="sr-only">{formatBRL(cents)}</span>
      <span aria-hidden="true" className="flex items-baseline">
        <span className="mr-1.5 text-[21px] text-nevoa">R$</span>
        <span className="text-[46px] leading-none">{reais}</span>
        <span className="text-[24px]">,{centavos}</span>
      </span>
    </span>
  )
}

function Summary({ view }: { view: ExpensesView }) {
  const { me } = view
  const myPix = view.people[view.myId]?.pixKey
  const extras = [
    me.sent > 0 ? `já devolveu ${formatBRL(me.sent)}` : null,
    me.received > 0 ? `já recebeu ${formatBRL(me.received)}` : null,
  ].filter(Boolean)

  return (
    <section aria-labelledby="resumo" className={`${cardClass} p-5`}>
      <h1 id="resumo" className="text-[15px] font-bold text-nevoa">
        Total da viagem
      </h1>
      <p className="mt-1.5">
        <BigMoney cents={view.total} />
      </p>
      <p className="mt-1.5 text-[15px] text-nevoa">
        {view.count === 1 ? '1 gasto lançado' : `${view.count} gastos lançados`}
      </p>

      <div className="mt-5 flex gap-2.5 rounded-2xl bg-espuma px-4 py-3.5">
        <span
          aria-hidden="true"
          className={`mt-[7px] h-2.5 w-2.5 shrink-0 rounded-full ${
            me.net > 0 ? 'bg-turquesa' : me.net < 0 ? 'bg-coral' : 'bg-ok'
          }`}
        />
        <div className="min-w-0">
          <p className="text-[16px] leading-snug">
            {me.net > 0 ? (
              <>
                Você tem <strong className="tabular-nums">{formatBRL(me.net)}</strong> para receber
              </>
            ) : me.net < 0 ? (
              <>
                Você tem <strong className="tabular-nums">{formatBRL(-me.net)}</strong> para pagar
              </>
            ) : (
              <strong>Você está quite</strong>
            )}
          </p>
          <p className="mt-1 text-[14px] leading-snug text-nevoa">
            Você pagou {formatBRL(me.paid)} e sua parte é {formatBRL(me.share)}
            {extras.length > 0 ? `; ${extras.join(' e ')}` : ''}.
          </p>
          {me.net > 0 && !myPix ? (
            <Link href="/perfil" className={buttonClass('link', 'mt-1')}>
              Cadastrar minha chave Pix para me pagarem
            </Link>
          ) : null}
        </div>
      </div>

      <Link href={`/viagens/${view.tripId}/gastos/novo`} className={buttonClass('primary', 'mt-5 w-full', 'lg')}>
        <IconPlus className="h-5 w-5" />
        Adicionar gasto
      </Link>
    </section>
  )
}

/** A rota do dinheiro: de quem paga até quem recebe, com o valor no caminho. */
function MoneyRoute({ amount, compact = false }: { amount: number; compact?: boolean }) {
  const dots: CSSProperties = {
    backgroundImage: 'radial-gradient(circle, #10A5A0 1.7px, transparent 2px)',
    backgroundSize: '9px 6px',
    backgroundRepeat: 'repeat-x',
    backgroundPosition: 'left center',
  }
  return (
    <div className="relative flex min-w-0 flex-1 items-center self-stretch">
      <span aria-hidden="true" className="absolute inset-x-1 top-1/2 h-1.5 -translate-y-1/2" style={dots} />
      <svg
        aria-hidden="true"
        viewBox="0 0 10 12"
        className="absolute right-0 top-1/2 h-3 w-2.5 -translate-y-1/2 text-turquesa-escuro"
      >
        <path d="M2 1.8 7.6 6 2 10.2" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span
        className={`relative mx-auto whitespace-nowrap rounded-full border-[1.5px] border-linha bg-papel font-display font-extrabold leading-none tabular-nums ${
          compact ? 'px-2.5 py-1 text-[16px]' : 'px-3 py-1.5 text-[19px]'
        }`}
      >
        {formatBRL(amount)}
      </span>
    </div>
  )
}

function SettleForm({
  action,
  transfer,
  children,
  variant,
  full = false,
  className = '',
}: {
  action: Action
  transfer: TransferView
  children: string
  variant: 'ghost' | 'link'
  full?: boolean
  className?: string
}) {
  return (
    <ActionForm action={action} className={className}>
      <input type="hidden" name="from" value={transfer.from} />
      <input type="hidden" name="to" value={transfer.to} />
      <input type="hidden" name="amount" value={String(transfer.amount)} />
      <SubmitButton variant={variant} className={full ? 'w-full' : ''} pendingLabel="Registrando…">
        {children}
      </SubmitButton>
    </ActionForm>
  )
}

/** O acerto de quem está vendo a tela: chave, Pix com valor e o "já paguei". */
function PayCard({ view, transfer, action }: { view: ExpensesView; transfer: TransferView; action: Action }) {
  const n = names(view)
  const receiver = n.short(transfer.to)
  return (
    <li className={`${cardClass} border-turquesa p-4 ring-1 ring-turquesa`}>
      <div className="flex items-center gap-2">
        <Avatar person={n.person(transfer.from)} size={42} />
        <MoneyRoute amount={transfer.amount} />
        <Avatar person={n.person(transfer.to)} size={42} />
      </div>
      <p className="mt-2.5 text-[16px]">
        <strong>Você</strong> paga <strong>{receiver}</strong>
      </p>

      {transfer.pix ? (
        <div className="mt-3 rounded-2xl bg-espuma p-3">
          <p className="text-[14px] font-bold text-nevoa">Chave Pix de {receiver}</p>
          <div className="mt-0.5 flex items-center gap-2">
            <span className="min-w-0 flex-1 truncate font-mono text-[15px]" title={transfer.pix.key}>
              {transfer.pix.key}
            </span>
            <CopyButton value={transfer.pix.key} compact />
          </div>
          {transfer.pix.copiaECola ? (
            <>
              <CopyButton
                value={transfer.pix.copiaECola}
                variant="dark"
                className="mt-3 w-full"
                label="Copiar Pix com o valor"
                copiedLabel="Copiado. Cole no app do banco"
              />
              <p className="mt-2 text-[13px] leading-snug text-nevoa">
                No banco, escolha Pix Copia e Cola e confira se o nome é de {receiver} antes de confirmar.
              </p>
            </>
          ) : (
            <p className="mt-2 text-[13px] leading-snug text-nevoa">
              Copie a chave e digite {formatBRL(transfer.amount)} no app do banco.
            </p>
          )}
        </div>
      ) : (
        <p className="mt-3 rounded-2xl bg-espuma p-3 text-[15px] leading-snug">
          {receiver} ainda não cadastrou a chave Pix. Peça no grupo para cadastrar no perfil.
        </p>
      )}

      <SettleForm action={action} transfer={transfer} variant="ghost" full className="mt-3">
        Já paguei
      </SettleForm>
    </li>
  )
}

/** Os outros acertos: quem recebe marca quando o Pix chegar. */
function TransferRow({ view, transfer, action }: { view: ExpensesView; transfer: TransferView; action: Action }) {
  const n = names(view)
  return (
    <li className="px-4 py-3.5">
      <div className="flex items-center gap-2">
        <Avatar person={n.person(transfer.from)} size={34} />
        <MoneyRoute amount={transfer.amount} compact />
        <Avatar person={n.person(transfer.to)} size={34} />
      </div>
      <div className="mt-1.5 flex min-h-11 flex-wrap items-center justify-between gap-x-3">
        <p className="text-[15px]">
          <strong>{n.short(transfer.from)}</strong> paga <strong>{n.short(transfer.to, false)}</strong>
        </p>
        {transfer.role === 'receber' ? (
          <SettleForm action={action} transfer={transfer} variant="ghost">
            Já recebi
          </SettleForm>
        ) : view.isOrganizer ? (
          <SettleForm action={action} transfer={transfer} variant="link">
            Marcar como pago
          </SettleForm>
        ) : null}
      </div>
    </li>
  )
}

function Transfers({ view, actions }: { view: ExpensesView; actions: ExpensesActions }) {
  if (view.transfers.length === 0) {
    return (
      <section className={`${cardClass} flex items-center gap-3 p-5`}>
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-ok-claro text-ok">
          <IconCheck className="h-5 w-5" />
        </span>
        <p className="text-[16px] leading-snug">
          <strong>Tudo certo.</strong> Ninguém deve nada para ninguém.
        </p>
      </section>
    )
  }
  const count = view.transfers.length
  const mine = view.transfers.filter((transfer) => transfer.role === 'pagar')
  const others = view.transfers.filter((transfer) => transfer.role !== 'pagar')
  return (
    <section aria-labelledby="acertar">
      <h2 id="acertar" className="titulo-secao">
        Para ficar quite
      </h2>
      <p className="mt-1 text-[15px] text-nevoa">
        {count === 1 ? 'Falta um Pix para todo mundo ficar quite.' : `Faltam ${count} Pix para todo mundo ficar quite.`}
      </p>
      {mine.length > 0 ? (
        <ul className="mt-3 space-y-3">
          {mine.map((transfer) => (
            <PayCard key={`${transfer.from}-${transfer.to}`} view={view} transfer={transfer} action={actions.addSettlement} />
          ))}
        </ul>
      ) : null}
      {others.length > 0 ? (
        <ul className={`${cardClass} mt-3 divide-y divide-linha`}>
          {others.map((transfer) => (
            <TransferRow key={`${transfer.from}-${transfer.to}`} view={view} transfer={transfer} action={actions.addSettlement} />
          ))}
        </ul>
      ) : null}
    </section>
  )
}

/** Barra que sai do meio: turquesa para quem recebe, coral para quem paga. */
function NetBar({ net, max }: { net: number; max: number }) {
  const width = max > 0 && net !== 0 ? Math.max((Math.abs(net) / max) * 50, 1.5) : 0
  return (
    <div aria-hidden="true" className="relative h-1.5 rounded-full bg-espuma">
      <span className="absolute -inset-y-0.5 left-1/2 w-0.5 -translate-x-1/2 rounded-full bg-linha" />
      {width > 0 ? (
        <span
          className={`absolute inset-y-0 rounded-full ${net > 0 ? 'bg-turquesa' : 'bg-coral'}`}
          style={net > 0 ? { left: '50%', width: `${width}%` } : { right: '50%', width: `${width}%` }}
        />
      ) : null}
    </div>
  )
}

function BalanceRow({ view, balance }: { view: ExpensesView; balance: Balance }) {
  const n = names(view)
  const isMe = balance.userId === view.myId
  return (
    <li className="px-4 py-3">
      <div className="flex items-center gap-3">
        <Avatar person={n.person(balance.userId)} size={36} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[16px] font-bold">
            {n.full(balance.userId)}
            {isMe ? <span className="font-normal text-nevoa"> (você)</span> : null}
          </p>
          <div className="mt-1.5">
            <NetBar net={balance.net} max={view.maxNet} />
          </div>
        </div>
        <div className="w-28 shrink-0 text-right">
          <p className="text-[13px] font-bold text-nevoa">
            {balance.net > 0 ? 'vai receber' : balance.net < 0 ? 'vai pagar' : 'quite'}
          </p>
          {balance.net !== 0 ? (
            <p className="font-display text-[17px] font-extrabold tabular-nums">{formatBRL(Math.abs(balance.net))}</p>
          ) : null}
        </div>
      </div>
    </li>
  )
}

function ExpenseItem({ view, item }: { view: ExpensesView; item: ExpenseItemView }) {
  const n = names(view)
  return (
    <li>
      <details className="group">
        <summary className="flex cursor-pointer list-none items-start gap-3 px-4 py-3.5 hover:bg-espuma/70 [&::-webkit-details-marker]:hidden">
          <CategoryIcon category={item.category} />
          <div className="min-w-0 flex-1">
            <div className="flex items-start gap-2">
              <p className="min-w-0 flex-1 text-[16px] font-bold leading-snug">{item.description}</p>
              <p className="shrink-0 font-display text-[17px] font-extrabold leading-snug tabular-nums">
                {formatBRL(item.amount)}
              </p>
              <IconChevronDown className="mt-1 h-4 w-4 shrink-0 text-nevoa transition-transform group-open:rotate-180" />
            </div>
            <p className="mt-0.5 text-[14px] leading-snug text-nevoa">{item.payerLine}</p>
          </div>
        </summary>
        <div className="border-t border-linha bg-espuma/60 px-4 pb-4 pt-3">
          <p className="text-[13px] font-bold text-nevoa">{item.splitLabel}</p>
          <ul className="mt-1.5 grid grid-cols-2 gap-x-5 gap-y-1 text-[14px]">
            {item.shares.map((share) => (
              <li key={share.userId} className="flex justify-between gap-2">
                <span className="truncate">{n.short(share.userId)}</span>
                <span className="tabular-nums">{formatBRL(share.amount)}</span>
              </li>
            ))}
          </ul>
          {item.canEdit ? (
            <Link href={`/viagens/${view.tripId}/gastos/${item.id}`} className={buttonClass('ghost', 'mt-3')}>
              Editar gasto
            </Link>
          ) : (
            <p className="mt-3 text-[13px] leading-snug text-nevoa">
              {item.locked
                ? 'Envolve quem saiu da viagem, então não muda mais.'
                : 'Quem lançou, quem pagou ou quem organiza pode editar.'}
            </p>
          )}
        </div>
      </details>
    </li>
  )
}

function SettlementItem({
  view,
  settlement,
  action,
}: {
  view: ExpensesView
  settlement: SettlementView
  action: Action
}) {
  const n = names(view)
  return (
    <li className="px-4 py-3.5">
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ok-claro text-ok">
          <IconCheck className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[16px]">
            <strong>{n.short(settlement.from)}</strong> pagou <strong>{n.short(settlement.to, false)}</strong>
          </p>
          <p className="text-[13px] text-nevoa">{settlement.dateLabel}</p>
        </div>
        <p className="shrink-0 font-display text-[17px] font-extrabold tabular-nums">{formatBRL(settlement.amount)}</p>
      </div>
      {settlement.canUndo ? (
        <ActionForm action={action} className="mt-1 pl-[52px]">
          <input type="hidden" name="settlement_id" value={settlement.id} />
          <ConfirmSubmit variant="link" label="Desfazer" confirmLabel="Desfazer acerto" pendingLabel="Desfazendo…" />
        </ActionForm>
      ) : null}
    </li>
  )
}

function PixStatus({ view }: { view: ExpensesView }) {
  const n = names(view)
  const total = view.memberIds.length
  const iMissPix = !view.people[view.myId]?.pixKey
  return (
    <section aria-labelledby="pix" className="space-y-3">
      <div>
        <h2 id="pix" className="titulo-secao">
          Chaves Pix
        </h2>
        <p className="mt-1 text-[15px] text-nevoa">
          {view.pixCount} de {total} {total === 1 ? 'pessoa cadastrou' : 'pessoas cadastraram'} a chave para receber.
        </p>
        {iMissPix ? (
          <Link href="/perfil" className={buttonClass('link', 'mt-1')}>
            Cadastrar minha chave Pix
          </Link>
        ) : null}
      </div>
      <ul className={`${cardClass} divide-y divide-linha`}>
        {view.memberIds.map((id) => (
          <li key={id} className="flex items-center gap-3 px-4 py-3">
            <Avatar person={n.person(id)} size={36} />
            <span className="min-w-0 flex-1 truncate text-[16px]">
              {n.full(id)}
              {id === view.myId ? <span className="text-nevoa"> (você)</span> : null}
            </span>
            {view.people[id]?.pixKey ? (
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

function EmptyExpenses({ view }: { view: ExpensesView }) {
  return (
    <div className="mt-7 space-y-9">
      <section className={`${cardClass} p-5`}>
        <span className="grid h-12 w-12 place-items-center rounded-full bg-turquesa-claro text-turquesa-escuro">
          <IconReceipt className="h-6 w-6" />
        </span>
        <h1 className="titulo-secao mt-4">Gastos e Pix</h1>
        <p className="mt-2 text-[16px] leading-relaxed">
          Lance cada gasto e quem pagou. O Viajaí divide, mostra quem deve para quem e monta o Pix com o valor
          certo.
        </p>
        <Link href={`/viagens/${view.tripId}/gastos/novo`} className={buttonClass('primary', 'mt-5 w-full', 'lg')}>
          <IconPlus className="h-5 w-5" />
          Adicionar o primeiro gasto
        </Link>
      </section>
      <PixStatus view={view} />
    </div>
  )
}

export function ExpensesScreen({ view, actions }: { view: ExpensesView; actions: ExpensesActions }) {
  if (view.count === 0 && view.settlements.length === 0) return <EmptyExpenses view={view} />

  return (
    <div className="mt-7 space-y-9">
      <Summary view={view} />
      <Transfers view={view} actions={actions} />

      {view.maxNet > 0 ? (
        <section aria-labelledby="saldos">
          <h2 id="saldos" className="titulo-secao">
            Saldo de cada um
          </h2>
          <ul className={`${cardClass} mt-3 divide-y divide-linha`}>
            {view.balances.map((balance) => (
              <BalanceRow key={balance.userId} view={view} balance={balance} />
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="lancados">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="lancados" className="titulo-secao">
            Gastos lançados <span className="font-sans text-[16px] font-normal text-nevoa">({view.count})</span>
          </h2>
          <Link href={`/viagens/${view.tripId}/gastos/novo`} className={buttonClass('link')}>
            Novo gasto
          </Link>
        </div>
        {view.days.length === 0 ? (
          <p className="mt-2 text-[15px] text-nevoa">Nenhum gasto lançado.</p>
        ) : (
          view.days.map((day) => (
            <div key={day.date} className="mt-4">
              <h3 className="mb-2 text-[14px] font-bold text-nevoa">{day.label}</h3>
              <ul className={`${cardClass} divide-y divide-linha overflow-hidden`}>
                {day.items.map((item) => (
                  <ExpenseItem key={item.id} view={view} item={item} />
                ))}
              </ul>
            </div>
          ))
        )}
      </section>

      {view.settlements.length > 0 ? (
        <section aria-labelledby="acertos">
          <h2 id="acertos" className="titulo-secao">
            Acertos feitos
          </h2>
          <ul className={`${cardClass} mt-3 divide-y divide-linha`}>
            {view.settlements.map((settlement) => (
              <SettlementItem key={settlement.id} view={view} settlement={settlement} action={actions.deleteSettlement} />
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  )
}
