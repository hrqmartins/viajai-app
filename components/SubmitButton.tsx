'use client'

import type { ReactNode } from 'react'
import { useFormStatus } from 'react-dom'
import { buttonClass, type ButtonSize, type ButtonVariant } from '@/lib/ui'

/** Botão de envio que se desativa e troca o texto enquanto o formulário envia. */
export function SubmitButton({
  children,
  pendingLabel,
  variant = 'primary',
  size,
  className = '',
  disabled = false,
}: {
  children: ReactNode
  pendingLabel?: ReactNode
  variant?: ButtonVariant
  size?: ButtonSize
  className?: string
  disabled?: boolean
}) {
  const { pending } = useFormStatus()
  return (
    <button
      type="submit"
      disabled={pending || disabled}
      aria-busy={pending}
      className={buttonClass(variant, className, size)}
    >
      {pending && pendingLabel ? pendingLabel : children}
    </button>
  )
}
