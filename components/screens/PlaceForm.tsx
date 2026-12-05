'use client'

import { useActionState } from 'react'
import type { ActionState } from '@/lib/action-state'
import { PLACE_CATEGORIES, isPlaceCategory, type PlaceCategory } from '@/lib/places'
import { alertClass, hintClass, inputClass, labelClass } from '@/lib/ui'
import { PlaceCategoryIcon } from '../PlaceCategoryIcon'
import { SubmitButton } from '../SubmitButton'

export type PlaceFormDefaults = { name: string; category: PlaceCategory; note: string }

export type PlaceFormLink = {
  url: string
  source: string
  siteName: string
  imageUrl: string | null
  lat: number | null
  lng: number | null
}

const chip =
  'inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border-[1.5px] border-linha bg-papel pl-1.5 pr-4 text-[15px] font-bold text-oceano transition-colors peer-checked:border-turquesa-escuro peer-checked:bg-turquesa-claro peer-focus-visible:outline-[2.5px] peer-focus-visible:outline-offset-2 peer-focus-visible:outline-oceano peer-focus-visible:outline-solid'

/**
 * Nome, categoria e "por que ir". O link e a foto vêm da prévia e seguem
 * escondidos; o servidor baixa a foto de novo na hora de salvar.
 */
export function PlaceForm({
  mode,
  action,
  defaults,
  link = null,
}: {
  mode: 'create' | 'edit'
  action: (state: ActionState, formData: FormData) => Promise<ActionState>
  defaults: PlaceFormDefaults
  link?: PlaceFormLink | null
}) {
  const [state, formAction] = useActionState(action, null)
  // Depois de um erro, os campos voltam com o que a pessoa tinha digitado.
  const values = state?.values
  const name = values?.name ?? defaults.name
  const note = values?.note ?? defaults.note
  const category = isPlaceCategory(values?.category) ? values.category : defaults.category

  return (
    <form action={formAction} className="mt-7 space-y-7">
      {link ? (
        <>
          <input type="hidden" name="url" value={link.url} />
          <input type="hidden" name="source" value={link.source} />
          <input type="hidden" name="site_name" value={link.siteName} />
          <input type="hidden" name="image_url" value={link.imageUrl ?? ''} />
          <input type="hidden" name="lat" value={link.lat ?? ''} />
          <input type="hidden" name="lng" value={link.lng ?? ''} />
        </>
      ) : null}

      <div>
        <label htmlFor="name" className={labelClass}>
          Nome do lugar
        </label>
        <input
          key={`name-${name}`}
          id="name"
          name="name"
          required
          maxLength={120}
          autoComplete="off"
          autoFocus={mode === 'create' && !name}
          placeholder="Cachoeira do Tobogã"
          defaultValue={name}
          className={`${inputClass} mt-2`}
        />
      </div>

      <fieldset>
        <legend className={labelClass}>Categoria</legend>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {PLACE_CATEGORIES.map((item) => (
            <label key={`${item.id}-${category}`} className="relative">
              <input
                type="radio"
                name="category"
                value={item.id}
                defaultChecked={category === item.id}
                className="peer sr-only"
              />
              <span className={chip}>
                <PlaceCategoryIcon category={item.id} size={32} />
                {item.label}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor="note" className={labelClass}>
          Por que ir? <span className="font-normal text-nevoa">(opcional)</span>
        </label>
        <textarea
          key={`note-${note}`}
          id="note"
          name="note"
          rows={3}
          maxLength={280}
          placeholder="O peixe na folha de bananeira, o pôr do sol, a trilha curta…"
          defaultValue={note}
          className={`${inputClass} mt-2 resize-y leading-snug`}
        />
        <p className={hintClass}>Ajuda o grupo a decidir o voto.</p>
      </div>

      {state?.error ? (
        <p role="alert" className={alertClass.erro}>
          {state.error}
        </p>
      ) : null}

      <SubmitButton size="lg" className="w-full" pendingLabel={mode === 'create' ? 'Salvando a foto…' : 'Salvando…'}>
        {mode === 'create' ? 'Salvar lugar' : 'Salvar alterações'}
      </SubmitButton>
    </form>
  )
}
