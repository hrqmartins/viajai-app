import { COVER_STYLES } from '@/lib/trips'
import type { Person } from '@/lib/types'

function tintFor(id: string) {
  let hash = 0
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return COVER_STYLES[hash % COVER_STYLES.length]
}

export function initials(name: string, single = false): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  const first = parts[0][0] ?? ''
  const last = !single && parts.length > 1 ? (parts[parts.length - 1][0] ?? '') : ''
  return (first + last).toUpperCase()
}

export function Avatar({
  person,
  size = 32,
  className = '',
  single = false,
  plain = false,
  ring,
}: {
  person: Person
  size?: number
  className?: string
  /** Só a primeira inicial (nas pilhas, onde as fotos se sobrepõem). */
  single?: boolean
  /** Fundo branco: para avatares em cima dos cartões coloridos. */
  plain?: boolean
  /** Cor do anel que separa um avatar do outro na pilha. */
  ring?: string
}) {
  const style = {
    width: size,
    height: size,
    boxShadow: ring ? `0 0 0 2px ${ring}` : undefined,
  }
  if (person.avatarUrl && person.avatarUrl.startsWith('https://')) {
    return (
      // Fotos do Google vêm de outro domínio; <img> simples evita configurar o next/image.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={person.avatarUrl}
        alt=""
        width={size}
        height={size}
        referrerPolicy="no-referrer"
        className={`shrink-0 rounded-full bg-linha object-cover ${className}`}
        style={style}
      />
    )
  }
  const tint = plain ? { bg: '#FFFFFF', fg: '#072A31' } : tintFor(person.id)
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center rounded-full font-bold leading-none ${className}`}
      style={{ ...style, backgroundColor: tint.bg, color: tint.fg, fontSize: Math.round(size * 0.4) }}
    >
      {initials(person.name, single)}
    </span>
  )
}

export function AvatarStack({
  people,
  total,
  max = 4,
  size = 30,
  ring = '#FFFFFF',
  plain = false,
}: {
  people: Person[]
  total?: number
  max?: number
  size?: number
  ring?: string
  plain?: boolean
}) {
  const count = total ?? people.length
  const shown = people.slice(0, max)
  const extra = count - shown.length
  const names = people.map((person) => person.name.split(/\s+/)[0])
  const label =
    count === 0
      ? 'Ninguém ainda'
      : extra > 0
        ? `${names.slice(0, max).join(', ')} e mais ${extra}`
        : names.join(', ')

  return (
    <div className="flex items-center" role="img" aria-label={label}>
      {shown.map((person, index) => (
        <span key={person.id} className={index === 0 ? '' : '-ml-2'}>
          <Avatar person={person} size={size} single plain={plain} ring={ring} />
        </span>
      ))}
      {extra > 0 ? (
        <span
          className="-ml-2 grid place-items-center rounded-full text-[12px] font-bold text-abismo"
          style={{
            width: size,
            height: size,
            backgroundColor: plain ? 'rgba(255,255,255,0.72)' : '#DCF2EF',
            boxShadow: `0 0 0 2px ${ring}`,
          }}
        >
          +{extra}
        </span>
      ) : null}
    </div>
  )
}
