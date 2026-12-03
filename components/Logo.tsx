import { LETREIRO, PINO, TOM } from '@/lib/rotas'

const LARGURA = 383.5
const ALTURA = 119.32

/** Marca completa: símbolo + letreiro "Viajaí", desenhados em vetor (não dependem de fonte). */
export function Logo({
  height = 28,
  tone = 'cor',
  className = '',
}: {
  height?: number
  /** "cor" para fundos claros; "claro" para fundos escuros. */
  tone?: 'cor' | 'claro'
  className?: string
}) {
  const tinta = tone === 'claro' ? '#FFFFFF' : TOM.oceano
  const ponto = tone === 'claro' ? '#FFFFFF' : TOM.oceano
  return (
    <svg
      viewBox={`0 8.18 ${LARGURA} ${ALTURA}`}
      width={Math.round((height * LARGURA) / ALTURA)}
      height={height}
      role="img"
      aria-label="Viajaí"
      className={`block shrink-0 ${className}`}
    >
      <g transform="translate(-25.65 -6.07) scale(1.14)">
        <g fill="none" strokeWidth={13.2} strokeLinejoin="round">
          <path d={PINO.esquerda} stroke={TOM.turquesa} strokeLinecap="round" />
          <path d={PINO.direita} stroke={TOM.coral} strokeLinecap="round" />
          <path d={PINO.volta} stroke={TOM.turquesa} strokeLinecap="butt" />
        </g>
        <circle cx={PINO.centro[0]} cy={PINO.centro[1]} r={9} fill={ponto} />
      </g>
      <g transform="translate(115.5 0)">
        <path
          d={LETREIRO.tracos}
          fill="none"
          stroke={tinta}
          strokeWidth={13}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {LETREIRO.pingos.map(([cx, cy]) => (
          <circle key={cx} cx={cx} cy={cy} r={7.6} fill={tinta} />
        ))}
        <path d={LETREIRO.acento} fill="none" stroke={TOM.coral} strokeWidth={13} strokeLinecap="round" />
      </g>
    </svg>
  )
}

/**
 * Só o pino. "pontilhado" desenha o contorno em pontos, na cor do texto:
 * um destino que ainda não foi marcado (estados vazios).
 */
export function PinMark({
  size = 32,
  pontilhado = false,
  className = '',
}: {
  size?: number
  pontilhado?: boolean
  className?: string
}) {
  const [x, y, w, h] = PINO.caixa
  const cor = (tom: string) => (pontilhado ? 'currentColor' : tom)
  return (
    <svg
      viewBox={`${x} ${y} ${w} ${h}`}
      width={Math.round((size * w) / h)}
      height={size}
      aria-hidden="true"
      className={`block shrink-0 ${className}`}
    >
      <g
        fill="none"
        strokeWidth={13}
        strokeLinejoin="round"
        strokeLinecap="round"
        strokeDasharray={pontilhado ? '0.01 21' : undefined}
      >
        <path d={PINO.esquerda} stroke={cor(TOM.turquesa)} />
        <path d={PINO.direita} stroke={cor(TOM.coral)} />
        {pontilhado ? null : <path d={PINO.volta} stroke={TOM.turquesa} strokeLinecap="butt" />}
      </g>
      <circle cx={PINO.centro[0]} cy={PINO.centro[1]} r={9} fill={cor(TOM.oceano)} />
    </svg>
  )
}
