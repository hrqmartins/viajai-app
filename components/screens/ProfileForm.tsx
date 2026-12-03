'use client'

import { useActionState } from 'react'
import type { ActionState } from '@/lib/action-state'
import { alertClass, hintClass, inputClass, labelClass } from '@/lib/ui'
import { SubmitButton } from '../SubmitButton'

export function ProfileForm({
  action,
  defaults,
}: {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>
  defaults: { display_name: string; pix_key: string }
}) {
  const [state, formAction] = useActionState(action, null)
  const values = state?.values ?? defaults

  return (
    <form action={formAction} className="mt-7 space-y-7">
      <div>
        <label htmlFor="display_name" className={labelClass}>
          Seu nome
        </label>
        <input
          id="display_name"
          name="display_name"
          required
          maxLength={60}
          autoComplete="name"
          defaultValue={values.display_name}
          className={`${inputClass} mt-2`}
        />
        <p className={hintClass}>É assim que o grupo vê você.</p>
      </div>

      <div>
        <label htmlFor="pix_key" className={labelClass}>
          Chave Pix
        </label>
        <input
          id="pix_key"
          name="pix_key"
          maxLength={77}
          autoComplete="off"
          spellCheck={false}
          placeholder="CPF, celular, e-mail ou chave aleatória"
          defaultValue={values.pix_key}
          className={`${inputClass} mt-2 font-mono text-[16px] placeholder:font-sans`}
        />
        <p className={hintClass}>
          Aparece só para quem viaja com você, na hora de acertar as contas.
        </p>
      </div>

      {state?.error ? (
        <p role="alert" className={alertClass.erro}>
          {state.error}
        </p>
      ) : null}
      {state?.ok ? (
        <p role="status" className={alertClass.ok}>
          {state.ok}
        </p>
      ) : null}

      <SubmitButton size="lg" className="w-full" pendingLabel="Salvando…">
        Salvar perfil
      </SubmitButton>
    </form>
  )
}
