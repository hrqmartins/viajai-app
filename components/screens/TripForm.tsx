'use client'

import { useActionState, useState } from 'react'
import type { ActionState } from '@/lib/action-state'
import { COVER_STYLES, dateRangeParts, destinationCode, formatDateRange, tripTiming } from '@/lib/trips'
import { alertClass, hintClass, inputBase, inputClass, labelClass } from '@/lib/ui'
import { SubmitButton } from '../SubmitButton'
import { TripCard } from '../TripCard'

export type TripFormDefaults = {
  name: string
  destination: string
  start_date: string
  end_date: string
  cover_style: string
  code: string
}

const EMPTY: TripFormDefaults = {
  name: '',
  destination: '',
  start_date: '',
  end_date: '',
  cover_style: '0',
  code: '',
}

/**
 * Formulário de criar e editar viagem. O cartão no topo mostra o resultado
 * enquanto a pessoa preenche.
 */
export function TripForm({
  mode,
  action,
  today,
  defaults = EMPTY,
}: {
  mode: 'create' | 'edit'
  action: (state: ActionState, formData: FormData) => Promise<ActionState>
  today: string
  defaults?: TripFormDefaults
}) {
  const [state, formAction] = useActionState(action, null)
  const initial = state?.values ?? defaults

  const [name, setName] = useState(initial.name)
  const [destination, setDestination] = useState(initial.destination)
  const [start, setStart] = useState(initial.start_date)
  const [end, setEnd] = useState(initial.end_date)
  const [cover, setCover] = useState(Number(initial.cover_style) || 0)
  const [code, setCode] = useState(initial.code)

  const suggested = destinationCode(destination || 'Viajaí')
  const timing = tripTiming(start || null, end || null, today)
  const parts = dateRangeParts(start || null, end || null, today)

  return (
    <div>
      <TripCard
        size="lg"
        className="mt-5"
        data={{
          code: /^[A-Z]{3}$/.test(code) ? code : destination ? suggested : '···',
          name: name || 'Nome da viagem',
          destination: destination || 'Destino',
          dateLabel: formatDateRange(start || null, end || null, today),
          dateFrom: parts?.from,
          dateTo: parts?.to,
          timingLabel: timing.label,
          phase: timing.phase,
          cover,
        }}
      />

      <form action={formAction} className="mt-9 space-y-7">
        <div>
          <label htmlFor="name" className={labelClass}>
            Nome da viagem
          </label>
          <input
            id="name"
            name="name"
            required
            maxLength={80}
            autoComplete="off"
            placeholder="Réveillon em Trancoso"
            value={name}
            onChange={(event) => setName(event.target.value)}
            className={`${inputClass} mt-2`}
          />
        </div>

        <div>
          <label htmlFor="destination" className={labelClass}>
            Destino
          </label>
          <input
            id="destination"
            name="destination"
            required
            maxLength={120}
            autoComplete="off"
            placeholder="Trancoso, BA"
            value={destination}
            onChange={(event) => setDestination(event.target.value)}
            className={`${inputClass} mt-2`}
          />
        </div>

        <fieldset>
          <legend className={labelClass}>Datas</legend>
          <div className="mt-2 grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-[14px] font-bold text-nevoa">Ida</span>
              <input
                type="date"
                name="start_date"
                value={start}
                onChange={(event) => setStart(event.target.value)}
                className={`${inputClass} mt-1`}
              />
            </label>
            <label className="block">
              <span className="text-[14px] font-bold text-nevoa">Volta</span>
              <input
                type="date"
                name="end_date"
                value={end}
                min={start || undefined}
                onChange={(event) => setEnd(event.target.value)}
                className={`${inputClass} mt-1`}
              />
            </label>
          </div>
          <p className={hintClass}>Pode deixar em branco e decidir com o grupo depois.</p>
        </fieldset>

        <fieldset>
          <legend className={labelClass}>Cor do cartão</legend>
          <div className="mt-3 grid grid-cols-3 gap-x-2 gap-y-4 sm:grid-cols-6">
            {COVER_STYLES.map((style) => (
              <label key={style.id} className="group flex cursor-pointer flex-col items-center gap-1.5">
                <input
                  type="radio"
                  name="cover_style"
                  value={style.id}
                  checked={cover === style.id}
                  onChange={() => setCover(style.id)}
                  className="peer sr-only"
                />
                <span
                  aria-hidden="true"
                  className="block h-12 w-12 rounded-full ring-[3px] ring-transparent ring-offset-[3px] ring-offset-espuma transition-shadow peer-checked:ring-oceano peer-focus-visible:outline-[2.5px] peer-focus-visible:outline-offset-[6px] peer-focus-visible:outline-oceano peer-focus-visible:outline-solid"
                  style={{ backgroundColor: style.bg }}
                />
                <span className="text-[13px] font-bold text-nevoa peer-checked:text-oceano">{style.name}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div>
          <label htmlFor="code" className={labelClass}>
            Código do destino
          </label>
          <input
            id="code"
            name="code"
            maxLength={3}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            placeholder={destination ? suggested : 'TRC'}
            value={code}
            onChange={(event) => setCode(event.target.value.toUpperCase().replace(/[^A-Z]/g, ''))}
            className={`${inputBase} mt-2 w-32 font-mono text-[19px] uppercase tracking-[0.25em]`}
          />
          <p className={hintClass}>
            {destination
              ? `Três letras, como nas etiquetas de bagagem. Em branco, usamos ${suggested}.`
              : 'Três letras, como nas etiquetas de bagagem. Em branco, criamos a partir do destino.'}
          </p>
        </div>

        {state?.error ? (
          <p role="alert" className={alertClass.erro}>
            {state.error}
          </p>
        ) : null}

        <SubmitButton size="lg" className="w-full" pendingLabel={mode === 'create' ? 'Criando…' : 'Salvando…'}>
          {mode === 'create' ? 'Criar viagem' : 'Salvar alterações'}
        </SubmitButton>
      </form>
    </div>
  )
}
