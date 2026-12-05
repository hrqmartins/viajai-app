'use client'

import { useActionState, useRef, useState } from 'react'
import type { ActionState } from '@/lib/action-state'
import {
  BOOKING_FILE_MAX_BYTES,
  BOOKING_FILE_TYPES,
  BOOKING_KINDS,
  isBookingKind,
  type BookingFormValues,
  type BookingKind,
} from '@/lib/bookings'
import { createClient } from '@/lib/supabase/client'
import { alertClass, buttonClass, hintClass, inputClass, labelClass } from '@/lib/ui'
import { BookingKindIcon } from '../BookingKindIcon'
import { IconReceipt } from '../icons'
import { SubmitButton } from '../SubmitButton'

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
  tripId,
  action,
  defaults,
}: {
  mode: 'create' | 'edit'
  tripId: string
  action: (state: ActionState, formData: FormData) => Promise<ActionState>
  defaults: BookingFormValues
}) {
  const [state, formAction] = useActionState(action, null)
  const [uploading, setUploading] = useState(false)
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
        <p className={hintClass}>O link do e-mail da companhia ou do app de hospedagem.</p>
      </div>

      <BookingFileField
        tripId={tripId}
        path={values.file_path}
        name={values.file_name}
        onUploading={setUploading}
      />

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

      <SubmitButton size="lg" className="w-full" pendingLabel="Salvando…" disabled={uploading}>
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

/**
 * PDF ou foto da reserva. Vai direto do navegador para o Storage (bucket privado,
 * pasta da viagem); o formulário leva só o caminho. Só quem está na viagem abre.
 */
function BookingFileField({
  tripId,
  path,
  name,
  onUploading,
}: {
  tripId: string
  path: string
  name: string
  onUploading: (busy: boolean) => void
}) {
  const [file, setFile] = useState<{ path: string; name: string } | null>(path ? { path, name } : null)
  const [sending, setSending] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const input = useRef<HTMLInputElement | null>(null)

  async function send(chosen: File) {
    const ext = BOOKING_FILE_TYPES[chosen.type]
    if (!ext) return setProblem('Envie um PDF ou uma foto em JPG, PNG ou WebP.')
    if (chosen.size > BOOKING_FILE_MAX_BYTES) return setProblem('O arquivo pode ter até 10 MB.')
    setProblem(null)
    setSending(true)
    onUploading(true)
    const target = `${tripId}/${crypto.randomUUID()}.${ext}`
    const { error } = await createClient()
      .storage.from('reservas')
      .upload(target, chosen, { contentType: chosen.type, cacheControl: '3600', upsert: false })
    setSending(false)
    onUploading(false)
    if (error) return setProblem('Não deu para enviar o arquivo. Confira a internet e tente de novo.')
    setFile({ path: target, name: chosen.name.slice(0, 120) || `reserva.${ext}` })
  }

  return (
    <div>
      <p className={labelClass}>
        PDF ou foto <span className="font-normal text-nevoa">(opcional)</span>
      </p>
      <input type="hidden" name="file_path" value={file?.path ?? ''} />
      <input type="hidden" name="file_name" value={file?.name ?? ''} />
      {file && !sending ? (
        <div className="mt-2 flex items-center gap-3 rounded-2xl border-[1.5px] border-linha bg-papel py-2 pl-3 pr-2">
          <IconReceipt className="h-5 w-5 shrink-0 text-turquesa-escuro" />
          <span className="min-w-0 flex-1 truncate text-[15px] font-bold">{file.name}</span>
          <button type="button" onClick={() => input.current?.click()} className="min-h-11 px-2 text-[14px] font-bold text-turquesa-escuro">
            Trocar
          </button>
          <button type="button" onClick={() => setFile(null)} className="min-h-11 px-2 text-[14px] font-bold text-nevoa">
            Tirar
          </button>
        </div>
      ) : (
        <button
          type="button"
          disabled={sending}
          onClick={() => input.current?.click()}
          className={buttonClass('ghost', 'mt-2 w-full')}
        >
          {sending ? 'Enviando o arquivo…' : 'Anexar PDF ou foto'}
        </button>
      )}
      <input
        ref={input}
        type="file"
        accept="application/pdf,image/jpeg,image/png,image/webp"
        tabIndex={-1}
        aria-hidden="true"
        className="sr-only"
        onChange={(event) => {
          const chosen = event.target.files?.[0]
          event.target.value = ''
          if (chosen) void send(chosen)
        }}
      />
      {problem ? (
        <p role="alert" className="mt-2 text-[14px] font-bold text-perigo">
          {problem}
        </p>
      ) : (
        <p className={hintClass}>Cartão de embarque, voucher ou ingresso, até 10 MB. Só quem está na viagem abre.</p>
      )}
    </div>
  )
}
