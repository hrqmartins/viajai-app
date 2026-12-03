'use client'

import { useState } from 'react'
import { buttonClass, type ButtonVariant } from '@/lib/ui'
import { IconCheck, IconCopy } from './icons'

async function copyText(value: string) {
  try {
    await navigator.clipboard.writeText(value)
    return
  } catch {
    // Navegadores antigos ou sem permissão: cópia pelo método clássico.
  }
  const area = document.createElement('textarea')
  area.value = value
  area.setAttribute('readonly', '')
  area.style.position = 'fixed'
  area.style.opacity = '0'
  document.body.appendChild(area)
  area.select()
  try {
    document.execCommand('copy')
  } finally {
    area.remove()
  }
}

export function CopyButton({
  value,
  label = 'Copiar',
  copiedLabel = 'Copiado',
  variant = 'ghost',
  className = '',
  compact = false,
}: {
  value: string
  label?: string
  copiedLabel?: string
  variant?: ButtonVariant
  className?: string
  compact?: boolean
}) {
  const [copied, setCopied] = useState(false)

  async function handleCopy() {
    await copyText(value)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1800)
  }

  const classes = compact
    ? `inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full px-3 text-[14px] font-bold text-oceano hover:bg-papel ${className}`
    : buttonClass(variant, className)

  return (
    <button type="button" onClick={handleCopy} className={classes}>
      {copied ? <IconCheck className="h-4 w-4" /> : <IconCopy className="h-4 w-4" />}
      <span aria-live="polite">{copied ? copiedLabel : label}</span>
    </button>
  )
}
