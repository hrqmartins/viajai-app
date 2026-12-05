'use client'

import { useActionState, useState } from 'react'
import type { ActionState } from '@/lib/action-state'
import { BOOKING_KINDS, isBookingKind, type BookingFormValues, type BookingKind } from '@/lib/bookings'
import { alertClass, hintClass, inputClass, labelClass } from '@/lib/ui'
import { SubmitButton } from '../SubmitButton'
import { BookingKindIcon } from '../BookingKindIcon'

const chip =
  'inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border-[1.5px] border-linha bg-papel pl-1.5 pr-4 text-[15px] font-bold text-oceano transition-colors peer-checked:border-turquesa-escuro peer-checked:bg-turquesa-claro peer-focus-visible:outline-[2.5px] peer-focus-visible:outline-offset-2 peer-focus-visible:outline-oceano peer-focus-visible:outline-solid'

// Os nomes de início e fim mudam com o tipo, como aparecem no e-mail da reserva.
const MOMENTS: Record<BookingKind, { start: string; end: string; title: string; place: string }> = {
  voo: { start: 'Partida', end: 'Chegada', title: 'Ex.: Voo de ida GRU → BPS', place: 'Ex.: Guarulhos, terminal 2' },
  hospedagem: { start: 'Check-in', end: 'Check-out', title: 'Ex.: Pousada do Quadrado', place: 'Endereço da hospedagem' },
  carro: { start: 'Retirada', end: 'Devolução', title: 'Ex.: Carro no aeroporto', place: 'Onde retira o carro' },
  transporte: { start: 'Saída', end: 'Chegada', title: 'Ex.: Balsa para Arraial', place: 'De onde sai' },
  ingresso: { start: 'Começa', end: 'Termina', title: 'Ex.: Passeio de escuna', place: 'Onde é' },
  outro: { start: 'Começa', end: 'Termina', title: 'Nome da reserva', place: 'Endereço' },
}

export function BookingForm({
  mode,
  action,
  defaults,
}: {
  mode: 'create' | 'edit'
  action: (state: ActionState, formData: FormData) => Promise<ActionState>
  defaults: BookingFormValues
}) {
  const [state, formAction] = useActionState(action, null)
  // Depois de um erro, os campos voltam com o que a pessoa tinha digitado.
  const values = { ...defaults, ...(state?.values ?? {}) } as BookingFormValues
  const [kind, setKind] = useState<BookingKind>(isBookingKind(values.kind) ? values.kind : 'voo')
  const moments = MOMENTS[kind]

  return (
    <form key={JSON.stringify(state?.values ?? null)} action={formAction} className="mt-7 space-y-7">
      <fieldset>
        <legend className={labelClass}>Tipo</legend>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {BOOKING_KINDS.map((option) => (
            <label key={option.id}>
              <input
                type="radio"
                name="kind"
                value={option.id}
                defaultChecked={option.id === kind}
                onChange={() => setKind(option.id)}
                className="peer sr-only"
              />
              <span className={chip}>
                <BookingKindIcon kind={option.id} size={32} />
                {option.label}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor="title" className={labelClass}>
          Nome
        </label>
        <input id="title" name="title" required maxLength={120} defaultValue={values.title} placeholder={moments.title} className={`${inputClass} mt-2`} />
      </div>

      <div>
        <label htmlFor="code" className={labelClass}>
          Código da reserva <span className="font-normal text-nevoa">(opcional)</span>
        </label>
        <input
          id="code"
          name="code"
          maxLength={60}
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          defaultValue={values.code}
          placeholder="Localizador, número do pedido…"
          className={`${inputClass} mt-2 font-mono`}
        />
        <p className={hintClass}>Aparece para o grupo com botão de copiar.</p>
      </div>

      <MomentFields label={moments.start} dateName="starts_on" timeName="starts_at" date={values.starts_on} time={values.starts_at} />
      <MomentFields label={moments.end} dateName="ends_on" timeName="ends_at" date={values.ends_on} time={values.ends_at} />

      <div>
        <label htmlFor="location" className={labelClass}>
          Local <span className="font-normal text-nevoa">(opcional)</span>
        </label>
        <input id="location" name="location" maxLength={200} defaultValue={values.location} placeholder={moments.place} className={`${inputClass} mt-2`} />
      </div>

      <div>
        <label htmlFor="url" className={labelClass}>
          Link da reserva <span className="font-normal text-nevoa">(opcional)</span>
        </label>
        <input
          id="url"
          name="url"
          type="url"
          inputMode="url"
          autoCapitalize="none"
          spellCheck={false}
          defaultValue={values.url}
          placeholder="https://"
          className={`${inputClass} mt-2`}
        />
        <p className={hintClass}>O link do e-mail da companhia, do app de hospedagem ou do PDF no Drive.</p>
      </div>

      <div>
        <label htmlFor="notes" className={labelClass}>
          Observações <span className="font-normal text-nevoa">(opcional)</span>
        </label>
        <textarea
          id="notes"
          name="notes"
          rows={3}
          maxLength={500}
          defaultValue={values.notes}
          placeholder="Bagagem, quem está no nome da reserva, como chegar…"
          className={`${inputClass} mt-2 resize-y`}
        />
      </div>

      {state?.error ? (
        <p role="alert" className={alertClass.erro}>
          {state.error}
        </p>
      ) : null}

      <SubmitButton size="lg" className="w-full" pendingLabel="Salvando…">
        {mode === 'create' ? 'Salvar reserva' : 'Salvar alterações'}
      </SubmitButton>
    </form>
  )
}

function MomentFields({
  label,
  dateName,
  timeName,
  date,
  time,
}: {
  label: string
  dateName: string
  timeName: string
  date: string
  time: string
}) {
  return (
    <fieldset>
      <legend className={labelClass}>
        {label} <span className="font-normal text-nevoa">(opcional)</span>
      </legend>
      <div className="mt-2 grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] gap-2">
        <label>
          <span className="sr-only">Data</span>
          <input type="date" name={dateName} defaultValue={date} className={inputClass} />
        </label>
        <label>
          <span className="sr-only">Horário</span>
          <input type="time" name={timeName} step={300} defaultValue={time} className={inputClass} />
        </label>
      </div>
    </fieldset>
  )
}
