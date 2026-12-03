import type { CSSProperties } from 'react'
import { CONVERGENCIA, TOM, convergencia, type Origem } from '@/lib/rotas'

const ESPUMA = '#F5F9F8'
const NEVOA = '#4E6B71'

/**
 * Rotas que saem de lugares diferentes e chegam juntas no mesmo pino:
 * a ideia da marca contada com as pessoas da viagem.
 */
export function Rotas({
  origens,
  destino,
  formaPino = false,
  animar = false,
  rotulo,
  className = '',
}: {
  origens: Origem[]
  destino?: { nome: string; detalhe?: string }
  /** A primeira e a última rota continuam e desenham o próprio pino, como na logo. */
  formaPino?: boolean
  animar?: boolean
  /** Descrição para leitores de tela. */
  rotulo: string
  className?: string
}) {
  const { largura, topo, altura, base, traco } = CONVERGENCIA
  const g = convergencia(origens, formaPino)
  const atraso = (ms: number) => (animar ? ({ '--d': `${ms}ms` } as CSSProperties) : undefined)
  const chegada = 150 + origens.length * 110 + 1250
  const destinoX = g.pino.ladoDireito + traco / 2 + 12

  return (
    <svg
      viewBox={`0 ${topo} ${largura} ${altura}`}
      role="img"
      aria-label={rotulo}
      className={`block h-auto w-full font-sans ${className}`}
    >
      <g fill="none" strokeWidth={traco} strokeLinecap="round" strokeLinejoin="round">
        {g.rotas.map((rota) =>
          rota.pendente ? (
            <path
              key={rota.ordem}
              d={rota.d}
              stroke={rota.cor}
              strokeDasharray="0.01 17"
              className={animar ? 'rota-aparece' : undefined}
              style={atraso(chegada)}
            />
          ) : (
            <path
              key={rota.ordem}
              d={rota.d}
              stroke={rota.cor}
              pathLength={animar ? 1 : undefined}
              className={animar ? 'rota-anima' : undefined}
              style={atraso(150 + rota.ordem * 110)}
            />
          ),
        )}
        {g.formaPino ? (
          <path
            d={g.pino.volta}
            stroke={TOM.turquesa}
            strokeLinecap="butt"
            className={animar ? 'rota-aparece' : undefined}
            style={atraso(chegada - 120)}
          />
        ) : (
          <g className={animar ? 'rota-aparece' : undefined} style={atraso(chegada - 350)}>
            <path d={`${g.pino.ponta} ${g.pino.esquerda}`} stroke={TOM.turquesa} />
            <path d={`${g.pino.ponta} ${g.pino.direita}`} stroke={TOM.coral} />
            <path d={g.pino.volta} stroke={TOM.turquesa} strokeLinecap="butt" />
          </g>
        )}
      </g>

      <circle
        cx={g.pino.centro[0]}
        cy={g.pino.centro[1]}
        r={g.pino.raioPonto}
        fill={TOM.oceano}
        className={animar ? 'rota-surge' : undefined}
        style={atraso(chegada)}
      />

      {origens.map((origem, i) => (
        <g key={`${origem.nome}-${i}`}>
          <circle
            cx={g.xs[i]}
            cy={base}
            r={6.5}
            fill={ESPUMA}
            stroke={TOM[origem.tom]}
            strokeWidth={3.5}
            strokeDasharray={origem.pendente ? '2.4 3.4' : undefined}
            className={animar ? 'rota-surge' : undefined}
            style={atraso(i * 90)}
          />
          <text x={g.xs[i]} y={base + 29} textAnchor="middle" fontSize={14} fontWeight={700} fill={TOM.oceano}>
            {origem.nome}
          </text>
          {origem.detalhe ? (
            <text x={g.xs[i]} y={base + 46} textAnchor="middle" fontSize={12.5} fill={NEVOA}>
              {origem.detalhe}
            </text>
          ) : null}
        </g>
      ))}

      {destino ? (
        <g className={animar ? 'rota-aparece' : undefined} style={atraso(chegada + 120)}>
          <text x={destinoX} y={g.pino.centro[1] - 2} fontSize={15} fontWeight={700} fill={TOM.oceano}>
            {destino.nome}
          </text>
          {destino.detalhe ? (
            <text x={destinoX} y={g.pino.centro[1] + 17} fontSize={13} fill={NEVOA}>
              {destino.detalhe}
            </text>
          ) : null}
        </g>
      ) : null}
    </svg>
  )
}
