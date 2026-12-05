'use client'

import { useEffect, useRef, type ReactNode } from 'react'

/**
 * Faixa com rolagem lateral que já abre mostrando o item atual
 * (o dia escolhido no roteiro pode estar fora da tela, no fim da viagem).
 */
export function ScrollToCurrent({ children, className = '', label }: { children: ReactNode; className?: string; label: string }) {
  const ref = useRef<HTMLElement | null>(null)
  useEffect(() => {
    const current = ref.current?.querySelector<HTMLElement>('[aria-current="page"]')
    const strip = ref.current
    if (!current || !strip) return
    const offset = current.offsetLeft - (strip.clientWidth - current.clientWidth) / 2
    strip.scrollLeft = Math.max(0, offset)
  }, [])
  return (
    <nav ref={ref} aria-label={label} className={className}>
      {children}
    </nav>
  )
}
