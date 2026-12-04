'use client'

import { useActionState, useState } from 'react'
import type { ActionState } from '@/lib/action-state'
import { EXPENSE_CATEGORIES, type ExpenseCategory, type ExpenseFormDefaults } from '@/lib/expenses'
import { amountInputValue, formatBRL, parseMoney, splitEvenly } from '@/lib/money'
import { firstName } from '@/lib/trips'
import type { Person } from '@/lib/types'
import { alertClass, inputBase, inputClass, labelClass } from '@/lib/ui'
import { Avatar } from '../Avatar'
import { CategoryIcon } from '../CategoryIcon'
import { SubmitButton } from '../SubmitButton'

type SplitMode = 'igual' | 'valores'

const chip =
  'inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border-[1.5px] border-linha bg-papel text-[15px] font-bold text-oceano transition-colors peer-checked:border-turquesa-escuro peer-checked:bg-turquesa-claro peer-focus-visible:outline-[2.5px] peer-focus-visible:outline-offset-2 peer-focus-visible:outline-oceano peer-focus-visible:outline-solid'

/**
 * Lançar ou editar um gasto. O valor é a primeira coisa da tela; a divisão
 * mostra na hora quanto fica para cada pessoa.
 */
export function ExpenseForm({
  mode,
  action,
  people,
  myId,
  defaults,
}: {
  mode: 'create' | 'edit'
  action: (state: ActionState, formData: FormData) => Promise<ActionState>
  people: Person[]
  myId: string
  defaults: ExpenseFormDefaults
}) {
  const [state, formAction] = useActionState(action, null)

  const [amountText, setAmountText] = useState(defaults.amount)
  const [description, setDescription] = useState(defaults.description)
  const [category, setCategory] = useState<ExpenseCategory>(defaults.category)
  const [paidBy, setPaidBy] = useState(defaults.paid_by)
  const [spentOn, setSpentOn] = useState(defaults.spent_on)
  const [splitMode, setSplitMode] = useState<SplitMode>(defaults.split_mode)
  const [selected, setSelected] = useState<string[]>(defaults.split)
  const [shares, setShares] = useState<Record<string, string>>(defaults.shares)

  const amount = parseMoney(amountText)
  const validAmount = amount !== null && amount > 0
  const chosen = people.filter((person) => selected.includes(person.id)).map((person) => person.id)
  const equal: Record<string, number> = validAmount ? splitEvenly(amount, chosen, paidBy) : {}
  const customSum = chosen.reduce((sum, id) => sum + (parseMoney(shares[id] ?? '') ?? 0), 0)
  const missing = validAmount ? amount - customSum : null
  const everyone = chosen.length === people.length

  function toggle(id: string) {
    setSelected((current) => (current.includes(id) ? current.filter((value) => value !== id) : [...current, id]))
  }

  function chooseSplit(next: SplitMode) {
    setSplitMode(next)
    if (next === 'valores' && validAmount) {
      // Começa com a divisão igual preenchida: é só ajustar quem gastou diferente.
      setShares((current) => {
        const filled = { ...current }
        for (const id of chosen) if (!filled[id]) filled[id] = amountInputValue(equal[id] ?? 0)
        return filled
      })
    }
  }

  const label = (person: Person) => (person.id === myId ? 'Você' : firstName(person.name))

  return (
    <form action={formAction} className="mt-6 space-y-8">
      <div>
        <label htmlFor="amount" className={labelClass}>
          Quanto foi?
        </label>
        <div className="mt-2 flex items-baseline gap-2 rounded-[22px] border-[1.5px] border-linha bg-papel px-5 py-2.5 transition-colors focus-within:border-oceano focus-within:shadow-[0_0_0_1.5px_#0c3b45]">
          <span aria-hidden="true" className="font-display text-[26px] font-extrabold text-nevoa">
            R$
          </span>
          <input
            id="amount"
            name="amount"
            required
            inputMode="decimal"
            autoComplete="off"
            autoFocus={mode === 'create'}
            placeholder="0,00"
            value={amountText}
            onChange={(event) => setAmountText(event.target.value)}
            className="min-w-0 flex-1 bg-transparent py-1 font-display text-[40px] font-extrabold tabular-nums text-oceano outline-none placeholder:text-linha"
          />
        </div>
        {amountText && !validAmount ? (
          <p className="mt-1.5 text-[14px] font-bold text-perigo">Use só números, como 120,50.</p>
        ) : null}
      </div>

      <div>
        <label htmlFor="description" className={labelClass}>
          O que foi?
        </label>
        <input
          id="description"
          name="description"
          required
          maxLength={80}
          autoComplete="off"
          placeholder="Jantar no Bode do Nô"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          className={`${inputClass} mt-2`}
        />
      </div>

      <fieldset>
        <legend className={labelClass}>Categoria</legend>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {EXPENSE_CATEGORIES.map((item) => (
            <label key={item.id} className="relative">
              <input
                type="radio"
                name="category"
                value={item.id}
                checked={category === item.id}
                onChange={() => setCategory(item.id)}
                className="peer sr-only"
              />
              <span className={`${chip} pl-1.5 pr-4`}>
                <CategoryIcon category={item.id} size={32} />
                {item.label}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className={labelClass}>Quem pagou?</legend>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {people.map((person) => (
            <label key={person.id} className="relative">
              <input
                type="radio"
                name="paid_by"
                value={person.id}
                checked={paidBy === person.id}
                onChange={() => setPaidBy(person.id)}
                className="peer sr-only"
              />
              <span className={`${chip} pl-1.5 pr-4`}>
                <Avatar person={person} size={32} />
                {label(person)}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor="spent_on" className={labelClass}>
          Quando?
        </label>
        <input
          id="spent_on"
          type="date"
          name="spent_on"
          required
          value={spentOn}
          onChange={(event) => setSpentOn(event.target.value)}
          className={`${inputBase} mt-2 w-full sm:w-56`}
        />
      </div>

      <fieldset>
        <legend className={labelClass}>Dividir entre</legend>

        <div className="mt-2.5 grid grid-cols-2 gap-1 rounded-full bg-linha/60 p-1">
          {(['igual', 'valores'] as const).map((option) => (
            <label key={option} className="relative">
              <input
                type="radio"
                name="split_mode"
                value={option}
                checked={splitMode === option}
                onChange={() => chooseSplit(option)}
                className="peer sr-only"
              />
              <span className="flex h-10 cursor-pointer items-center justify-center rounded-full text-[15px] font-bold text-nevoa transition-colors peer-checked:bg-papel peer-checked:text-oceano peer-checked:shadow-[0_1px_2px_rgba(7,42,49,0.12)] peer-focus-visible:outline-[2.5px] peer-focus-visible:outline-offset-2 peer-focus-visible:outline-oceano peer-focus-visible:outline-solid">
                {option === 'igual' ? 'Igual para todos' : 'Valores diferentes'}
              </span>
            </label>
          ))}
        </div>

        <ul className="mt-3 divide-y divide-linha rounded-[22px] border border-linha bg-papel">
          {people.map((person) => {
            const isIn = selected.includes(person.id)
            return (
              <li key={person.id} className="flex min-h-[60px] items-center gap-3 px-4 py-2">
                <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                  <input
                    type="checkbox"
                    name="split"
                    value={person.id}
                    checked={isIn}
                    onChange={() => toggle(person.id)}
                    className="h-5 w-5 shrink-0 accent-turquesa-escuro"
                  />
                  <Avatar person={person} size={34} />
                  <span className={`truncate text-[16px] ${isIn ? 'font-bold' : 'text-nevoa'}`}>{label(person)}</span>
                </label>
                {isIn && splitMode === 'valores' ? (
                  <span className="flex shrink-0 items-baseline gap-1">
                    <span aria-hidden="true" className="text-[15px] font-bold text-nevoa">
                      R$
                    </span>
                    <input
                      name={`share_${person.id}`}
                      inputMode="decimal"
                      autoComplete="off"
                      aria-label={`Parte de ${person.name}`}
                      placeholder="0,00"
                      value={shares[person.id] ?? ''}
                      onChange={(event) => setShares((current) => ({ ...current, [person.id]: event.target.value }))}
                      className={`${inputBase} w-28 px-3 py-2 text-right text-[16px] tabular-nums`}
                    />
                  </span>
                ) : (
                  <span className="shrink-0 text-[15px] tabular-nums text-nevoa">
                    {isIn ? (validAmount ? formatBRL(equal[person.id] ?? 0) : '—') : 'fora'}
                  </span>
                )}
              </li>
            )
          })}
        </ul>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <button
            type="button"
            onClick={() => setSelected(everyone ? [] : people.map((person) => person.id))}
            className="min-h-11 text-[15px] font-bold text-oceano underline decoration-coral decoration-2 underline-offset-[5px]"
          >
            {everyone ? 'Desmarcar todos' : 'Marcar todos'}
          </button>
          {splitMode === 'valores' ? (
            <p
              aria-live="polite"
              className={`text-[15px] font-bold tabular-nums ${
                missing === 0 ? 'text-ok' : missing === null ? 'text-nevoa' : 'text-perigo'
              }`}
            >
              {missing === null
                ? 'Digite o total primeiro'
                : missing === 0
                  ? 'As partes fecham o total'
                  : missing > 0
                    ? `Faltam ${formatBRL(missing)}`
                    : `Passou ${formatBRL(-missing)}`}
            </p>
          ) : (
            <p className="text-[15px] text-nevoa">
              {chosen.length === 0
                ? 'Ninguém marcado'
                : chosen.length === 1
                  ? '1 pessoa'
                  : `${chosen.length} pessoas`}
            </p>
          )}
        </div>
      </fieldset>

      {state?.error ? (
        <p role="alert" className={alertClass.erro}>
          {state.error}
        </p>
      ) : null}

      <SubmitButton size="lg" className="w-full" pendingLabel="Salvando…">
        {mode === 'create' ? 'Salvar gasto' : 'Salvar alterações'}
      </SubmitButton>
    </form>
  )
}
