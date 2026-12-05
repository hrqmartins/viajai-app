import { tilesAround } from '@/lib/places'
import { PinMark } from './Logo'

/**
 * Pedacinho de mapa do OpenStreetMap com o pino do Viajaí no ponto.
 * Sem biblioteca: só as imagens dos tiles posicionadas em volta do ponto.
 * Com `fluid`, ocupa a largura toda (a janela interna é larga e fica centrada).
 */
export function MapThumb({
  lat,
  lng,
  width,
  height,
  zoom = 15,
  fluid = false,
  className = '',
  label,
}: {
  lat: number
  lng: number
  width: number
  height: number
  zoom?: number
  fluid?: boolean
  className?: string
  label?: string
}) {
  const tiles = tilesAround(lat, lng, zoom, width, height)
  return (
    <div
      role="img"
      aria-label={label ?? 'Mapa com o lugar marcado'}
      className={`relative overflow-hidden bg-[#E6EEEA] ${className}`}
      style={fluid ? { height } : { width, height }}
    >
      <div
        className="absolute"
        style={
          fluid
            ? { width, height, left: '50%', top: 0, transform: 'translateX(-50%)' }
            : { width, height, left: 0, top: 0 }
        }
      >
        {tiles.map((tile) => (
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
        <span
          className="absolute"
          style={{
            left: width / 2,
            top: height / 2,
            transform: 'translate(-50%, -92.6%)',
            filter: 'drop-shadow(0 1px 1.5px rgba(7, 42, 49, 0.45))',
          }}
        >
          <PinMark size={Math.round(Math.min(34, height * 0.32))} />
        </span>
      </div>
      <span className="absolute bottom-0 right-0 rounded-tl-md bg-papel/85 px-1 text-[9px] leading-[14px] text-nevoa">
        © OpenStreetMap
      </span>
    </div>
  )
}
