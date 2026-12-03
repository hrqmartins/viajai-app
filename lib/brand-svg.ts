// A marca em SVG puro, para as imagens geradas no servidor (ícones e prévia do convite).
import { CONVERGENCIA, LETREIRO, PINO, TOM, convergencia, type Origem } from './rotas'

export function svgDataUri(svg: string): string {
  return `data:image/svg+xml;base64,${btoa(svg)}`
}

const SVG = 'xmlns="http://www.w3.org/2000/svg"'

/** Ícone do app: pino branco e coral sobre turquesa. */
export function appIconSvg(rounded: boolean): string {
  return (
    `<svg ${SVG} viewBox="0 0 120 120">` +
    `<rect width="120" height="120" rx="${rounded ? 26 : 0}" fill="${TOM.turquesa}"/>` +
    '<g transform="translate(60 61) scale(0.74) translate(-60 -63)">' +
    '<g fill="none" stroke-width="16" stroke-linejoin="round">' +
    `<path d="${PINO.esquerda}" stroke="#FFFFFF" stroke-linecap="round"/>` +
    `<path d="${PINO.direita}" stroke="${TOM.coral}" stroke-linecap="round"/>` +
    `<path d="${PINO.volta}" stroke="#FFFFFF" stroke-linecap="butt"/>` +
    '</g>' +
    `<circle cx="60" cy="50" r="10" fill="${TOM.oceano}"/>` +
    '</g></svg>'
  )
}

/** Marca horizontal (símbolo + letreiro), proporção 383,5 × 119,32. */
export function logoSvg(): string {
  return (
    `<svg ${SVG} viewBox="0 8.18 383.5 119.32">` +
    '<g transform="translate(-25.65 -6.07) scale(1.14)">' +
    '<g fill="none" stroke-width="13.2" stroke-linejoin="round">' +
    `<path d="${PINO.esquerda}" stroke="${TOM.turquesa}" stroke-linecap="round"/>` +
    `<path d="${PINO.direita}" stroke="${TOM.coral}" stroke-linecap="round"/>` +
    `<path d="${PINO.volta}" stroke="${TOM.turquesa}" stroke-linecap="butt"/>` +
    '</g>' +
    `<circle cx="60" cy="50" r="9" fill="${TOM.oceano}"/>` +
    '</g>' +
    '<g transform="translate(115.5 0)">' +
    `<path d="${LETREIRO.tracos}" fill="none" stroke="${TOM.oceano}" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>` +
    LETREIRO.pingos.map(([cx, cy]) => `<circle cx="${cx}" cy="${cy}" r="7.6" fill="${TOM.oceano}"/>`).join('') +
    `<path d="${LETREIRO.acento}" fill="none" stroke="${TOM.coral}" stroke-width="13" stroke-linecap="round"/>` +
    '</g></svg>'
  )
}

/** Rotas chegando no pino, sem os nomes (proporção 360 × 224). */
export function convergenciaSvg(origens: Origem[]): string {
  const { largura, topo, base, traco } = CONVERGENCIA
  const g = convergencia(origens, false)
  const rotas = g.rotas
    .map((r) => `<path d="${r.d}" stroke="${r.cor}"${r.pendente ? ' stroke-dasharray="0.01 17"' : ''}/>`)
    .join('')
  const marcas = origens
    .map(
      (o, i) =>
        `<circle cx="${g.xs[i]}" cy="${base}" r="6.5" fill="#F5F9F8" stroke="${TOM[o.tom]}" stroke-width="3.5"${
          o.pendente ? ' stroke-dasharray="2.4 3.4"' : ''
        }/>`,
    )
    .join('')
  return (
    `<svg ${SVG} viewBox="0 ${topo} ${largura} ${base - topo + 14}">` +
    `<g fill="none" stroke-width="${traco}" stroke-linecap="round" stroke-linejoin="round">` +
    rotas +
    `<path d="${g.pino.ponta} ${g.pino.esquerda}" stroke="${TOM.turquesa}"/>` +
    `<path d="${g.pino.ponta} ${g.pino.direita}" stroke="${TOM.coral}"/>` +
    `<path d="${g.pino.volta}" stroke="${TOM.turquesa}" stroke-linecap="butt"/>` +
    '</g>' +
    `<circle cx="${g.pino.centro[0]}" cy="${g.pino.centro[1]}" r="${g.pino.raioPonto}" fill="${TOM.oceano}"/>` +
    marcas +
    '</svg>'
  )
}

/** Rotas do convite: quem organiza, o resto do grupo e a rota pontilhada de quem foi chamado. */
export function origensDoConvite(organizador: string | null, pessoas: number): Origem[] {
  const outras = Math.max(0, pessoas - 1)
  const origens: Origem[] = [{ nome: organizador ?? 'Quem organiza', detalhe: 'organiza', tom: 'turquesa' }]
  if (outras > 0) origens.push({ nome: `+${outras}`, detalhe: outras === 1 ? 'já vai' : 'já vão', tom: 'oceano' })
  origens.push({ nome: 'Você', detalhe: 'falta você', tom: 'coral', pendente: true })
  return origens
}
