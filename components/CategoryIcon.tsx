import type { ExpenseCategory } from '@/lib/expenses'
import { IconBed, IconCar, IconCart, IconFork, IconReceipt, IconSun } from './icons'

// Cada categoria pega um tom claro das cores do cartão da viagem; o traço é sempre abismo.
const STYLES: Record<ExpenseCategory, { Icon: typeof IconBed; bg: string }> = {
  hospedagem: { Icon: IconBed, bg: 'rgba(140, 203, 234, 0.36)' },
  comida: { Icon: IconFork, bg: '#FFE4DA' },
  transporte: { Icon: IconCar, bg: '#DCF2EF' },
  passeio: { Icon: IconSun, bg: 'rgba(246, 196, 69, 0.34)' },
  mercado: { Icon: IconCart, bg: 'rgba(78, 42, 94, 0.13)' },
  outro: { Icon: IconReceipt, bg: '#E8F0EE' },
}

export function CategoryIcon({
  category,
  size = 40,
  className = '',
}: {
  category: ExpenseCategory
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
