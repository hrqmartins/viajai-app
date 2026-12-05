import { frameRoute, type RoutePoint } from '@/lib/itinerary'

/**
 * Mapa do dia: as paradas numeradas ligadas na ordem, sobre o OpenStreetMap.
 * Sem biblioteca: tiles posicionados e um SVG por cima. A janela interna é
 * larga e fica centrada, então o mapa ocupa a largura que tiver.
 */
export function RouteMap({
  points,
  width = 640,
  height = 220,
  label,
}: {
  points: RoutePoint[]
  width?: number
  height?: number
  label: string
}) {
  const frame = frameRoute(points, width, height)
  if (!frame) return null
  const line = frame.points.map((point) => `${point.x},${point.y}`).join(' ')

  return (
    <div role="img" aria-label={label} className="relative overflow-hidden bg-[#E6EEEA]" style={{ height }}>
      <div className="absolute" style={{ width, height, left: '50%', top: 0, transform: 'translateX(-50%)' }}>
        {frame.tiles.map((tile) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={tile.key}
            src={tile.url}
            alt=""
            width={256}
            height={256}
            loading="lazy"
            decoding="async"
            draggable={false}
            className="absolute max-w-none select-none"
            style={{ left: tile.left, top: tile.top, width: 256, height: 256 }}
          />
        ))}
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true" className="absolute left-0 top-0">
          {frame.points.length > 1 ? (
            <>
              <polyline points={line} fill="none" stroke="#FFFFFF" strokeOpacity={0.9} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />
              <polyline points={line} fill="none" stroke="#10A5A0" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
            </>
          ) : null}
          {frame.points.map((point) => (
            <g key={point.number} transform={`translate(${point.x} ${point.y})`}>
              <circle r={13} fill="#FF6B45" stroke="#FFFFFF" strokeWidth={3} />
              <text
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={13}
                fontWeight={700}
                fill="#0C3B45"
                fontFamily="var(--font-sans)"
              >
                {point.number}
              </text>
            </g>
          ))}
        </svg>
      </div>
      <span className="absolute bottom-0 right-0 rounded-tl-md bg-papel/85 px-1 text-[9px] leading-[14px] text-nevoa">
        © OpenStreetMap
      </span>
    </div>
  )
}
