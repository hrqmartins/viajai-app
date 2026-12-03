import { ImageResponse } from 'next/og'
import { appIconSvg, svgDataUri } from './brand-svg'

/**
 * Ícone do app em PNG, gerado a partir do mesmo desenho da marca.
 * `rounded` para ícones comuns; sem cantos para o iOS e os ícones "maskable",
 * em que o próprio sistema recorta.
 */
export function appIconResponse(size: number, rounded = false): ImageResponse {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex' }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={svgDataUri(appIconSvg(rounded))} width={size} height={size} alt="" />
      </div>
    ),
    { width: size, height: size },
  )
}
