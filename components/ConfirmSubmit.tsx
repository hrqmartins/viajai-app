'use client'

import { useState, type ReactNode } from 'react'
import { useFormStatus } from 'react-dom'
import { buttonClass, type ButtonVariant } from '@/lib/ui'

/**
 * Ação destrutiva em dois toques: o primeiro pede confirmação,
 * o segundo envia o formulário. Precisa estar dentro de um <form>.
 */
export function ConfirmSubmit({
  label,
  confirmLabel,
  pendingLabel = 'Aguarde…',
  variant = 'ghost',
  className = '',
  disabled = false,
}: {
  label: ReactNode
  confirmLabel: ReactNode
  pendingLabel?: ReactNode
  variant?: ButtonVariant
  className?: string
  disabled?: boolean
}) {
  const [armed, setArmed] = useState(false)
  const { pending } = useFormStatus()

  if (!armed) {
    return (
      <button
        type="button"
        disabled={disabled}
        onClick={() => setArmed(true)}
        className={buttonClass(variant, className)}
      >
        {label}
      </button>
    )
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button type="submit" disabled={pending} autoFocus className={buttonClass('danger')}>
        {pending ? pendingLabel : confirmLabel}
      </button>
      <button
        type="button"
        disabled={pending}
        onClick={() => setArmed(false)}
        className={buttonClass('ghost')}
      >
        Cancelar
      </button>
    </span>
  )
}
