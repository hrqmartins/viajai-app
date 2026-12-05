import type { BookingKind } from '@/lib/bookings'
import { IconBed, IconBus, IconCar, IconPlane, IconReceipt, IconTicket } from './icons'

// Mesmos tons claros das categorias de lugares; o traço é sempre abismo.
const KIND_STYLE: Record<BookingKind, { Icon: typeof IconPlane; bg: string }> = {
  voo: { Icon: IconPlane, bg: 'rgba(140, 203, 234, 0.36)' },
  hospedagem: { Icon: IconBed, bg: '#DCF2EF' },
  carro: { Icon: IconCar, bg: 'rgba(246, 196, 69, 0.34)' },
  transporte: { Icon: IconBus, bg: '#FFE4DA' },
  ingresso: { Icon: IconTicket, bg: 'rgba(78, 42, 94, 0.13)' },
  outro: { Icon: IconReceipt, bg: '#E8F0EE' },
}

export function BookingKindIcon({ kind, size = 44 }: { kind: BookingKind; size?: number }) {
  const { Icon, bg } = KIND_STYLE[kind] ?? KIND_STYLE.outro
  return (
    <span
      aria-hidden="true"
      className="grid shrink-0 place-items-center rounded-2xl text-abismo"
      style={{ width: size, height: size, backgroundColor: bg }}
    >
      <Icon className="h-[52%] w-[52%]" />
    </span>
  )
}
