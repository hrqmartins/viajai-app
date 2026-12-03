'use client'

import { useActionState, type ReactNode } from 'react'
import type { ActionState } from '@/lib/action-state'

/** Formulário ligado a uma Server Action que pode devolver erro ou confirmação. */
export function ActionForm({
  action,
  children,
  className = '',
}: {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>
  children: ReactNode
  className?: string
}) {
  const [state, formAction] = useActionState(action, null)
  return (
    <form action={formAction} className={className}>
      {children}
      {state?.error ? (
        <p role="alert" className="mt-2 basis-full text-[14px] font-bold text-perigo">
          {state.error}
        </p>
      ) : null}
      {state?.ok ? (
        <p role="status" className="mt-2 basis-full text-[14px] font-bold text-ok">
          {state.ok}
        </p>
      ) : null}
    </form>
  )
}
