import type { PlaceCategory } from '@/lib/places'
import { IconBag, IconCompass, IconFork, IconMoon, IconPin, IconWave } from './icons'

// Tons claros das cores do cartão da viagem; o traço é sempre abismo.
const STYLES: Record<PlaceCategory, { Icon: typeof IconPin; bg: string }> = {
  passeio: { Icon: IconCompass, bg: 'rgba(140, 203, 234, 0.36)' },
  comida: { Icon: IconFork, bg: '#FFE4DA' },
  praia: { Icon: IconWave, bg: '#DCF2EF' },
  noite: { Icon: IconMoon, bg: 'rgba(78, 42, 94, 0.13)' },
  compras: { Icon: IconBag, bg: 'rgba(246, 196, 69, 0.34)' },
  outro: { Icon: IconPin, bg: '#E8F0EE' },
}

export function placeCategoryTint(category: PlaceCategory): string {
  return (STYLES[category] ?? STYLES.outro).bg
}

export function PlaceCategoryIcon({
  category,
  size = 32,
  className = '',
}: {
  category: PlaceCategory
  size?: number
  className?: string
}) {
  const { Icon, bg } = STYLES[category] ?? STYLES.outro
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center rounded-full text-abismo ${className}`}
      style={{ width: size, height: size, backgroundColor: bg }}
    >
      <Icon className="h-[55%] w-[55%]" />
    </span>
  )
}

/** Quadro grande com o ícone da categoria, para lugar sem foto nem mapa. */
export function PlaceCategoryTile({ category, className = '' }: { category: PlaceCategory; className?: string }) {
  const { Icon, bg } = STYLES[category] ?? STYLES.outro
  return (
    <span aria-hidden="true" className={`grid place-items-center text-abismo ${className}`} style={{ backgroundColor: bg }}>
      <Icon className="h-10 w-10 opacity-80" />
    </span>
  )
}
