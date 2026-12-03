// Geometria da marca. O símbolo do Viajaí é um pino desenhado por duas rotas
// (turquesa e coral) que se encontram no topo; a mesma ideia vira ilustração:
// várias rotas saindo de lugares diferentes e chegando no mesmo destino.

export type Ponto = [number, number]
export type Tom = 'turquesa' | 'coral' | 'oceano'

export const TOM: Record<Tom, string> = {
  turquesa: '#10A5A0',
  coral: '#FF6B45',
  oceano: '#0C3B45',
}

/** Pino no espaço original do símbolo: ponta em (60,106), topo em (60,20), raio 30. */
export const PINO = {
  esquerda: 'M60 106 L34.67 66.07 A30 30 0 0 1 60 20',
  direita: 'M60 106 L85.33 66.07 A30 30 0 0 0 60 20',
  volta: 'M49.74 21.81 A30 30 0 0 1 60 20',
  centro: [60, 50] as Ponto,
  /** Caixa do símbolo com o traço 13 (x, y, largura, altura). */
  caixa: [22.5, 12.5, 75, 101] as const,
}

/** Letreiro "Viajaí" em traço único (traço 13), desenhado para a marca. */
export const LETREIRO = {
  tracos:
    'M6.5 28.5 L31 93.5 L55.5 28.5 M72.5 50.5 L72.5 93.5 M139.5 72 A22 22 0 1 1 95.5 72 A22 22 0 1 1 139.5 72 M139.5 50.5 L139.5 93.5 M162.5 50.5 L162.5 106 A15 15 0 0 1 147.5 121 L143.5 121 M229.5 72 A22 22 0 1 1 185.5 72 A22 22 0 1 1 229.5 72 M229.5 50.5 L229.5 93.5 M252.5 50.5 L252.5 93.5',
  pingos: [
    [72.5, 30],
    [162.5, 30],
  ] as Ponto[],
  acento: 'M250 36 L261 25',
}

const arred = (n: number) => Math.round(n * 100) / 100
const entre = (a: Ponto, b: Ponto, t: number): Ponto => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]

/** Curva cúbica; com `ate` < 1 devolve só o começo dela (para a rota que ainda não chegou). */
function curva(p0: Ponto, p1: Ponto, p2: Ponto, p3: Ponto, ate = 1): string {
  let [b, c, d] = [p1, p2, p3]
  if (ate < 1) {
    const ab = entre(p0, p1, ate)
    const bc = entre(p1, p2, ate)
    const cd = entre(p2, p3, ate)
    const abc = entre(ab, bc, ate)
    d = entre(abc, entre(bc, cd, ate), ate)
    b = ab
    c = abc
  }
  const n = (p: Ponto) => `${arred(p[0])} ${arred(p[1])}`
  return `M${n(p0)} C${n(b)} ${n(c)} ${n(d)}`
}

/** O pino da marca levado para outra posição e escala, a partir da ponta. */
export function pinoEm(ponta: Ponto, escala: number) {
  const X = (x: number) => arred(ponta[0] + (x - 60) * escala)
  const Y = (y: number) => arred(ponta[1] + (y - 106) * escala)
  const r = arred(30 * escala)
  return {
    /** Continuação a partir da ponta: subida e arco da esquerda. */
    esquerda: `L${X(34.67)} ${Y(66.07)} A${r} ${r} 0 0 1 ${X(60)} ${Y(20)}`,
    direita: `L${X(85.33)} ${Y(66.07)} A${r} ${r} 0 0 0 ${X(60)} ${Y(20)}`,
    volta: `M${X(49.74)} ${Y(21.81)} A${r} ${r} 0 0 1 ${X(60)} ${Y(20)}`,
    ponta: `M${X(60)} ${Y(106)}`,
    centro: [X(60), Y(50)] as Ponto,
    raioPonto: arred(8 * escala),
    ladoDireito: X(90),
  }
}

export type Origem = {
  nome: string
  detalhe?: string
  tom: Tom
  /** Rota pontilhada que ainda não chegou (quem foi convidado e não entrou). */
  pendente?: boolean
}

export type Rota = {
  d: string
  cor: string
  pendente: boolean
  /** Rota de fora que continua e desenha o lado do pino. */
  formaPino: boolean
  ordem: number
}

/** Medidas da ilustração de rotas (viewBox 360 × 262). */
export const CONVERGENCIA = {
  largura: 360,
  topo: 52,
  altura: 262,
  ponta: [180, 168] as Ponto,
  base: 262,
  escala: 1.2,
  traco: 11,
}

/**
 * Rotas saindo da base, cada uma de um lugar, e chegando juntas na ponta do pino.
 * Com `formaPino`, a primeira e a última rota seguem caminho e desenham o próprio pino.
 */
export function convergencia(origens: Origem[], formaPino = false) {
  const { largura, ponta, base, escala } = CONVERGENCIA
  const total = origens.length
  const xs = total === 1 ? [largura / 2] : origens.map((_, i) => 36 + (i * (largura - 72)) / (total - 1))
  const pino = pinoEm(ponta, escala)

  const rotas: Rota[] = origens.map((origem, i) => {
    const x = xs[i]
    const pendente = Boolean(origem.pendente)
    let d = curva([x, base], [x, base - 54], [ponta[0], ponta[1] + 52], ponta, pendente ? 0.74 : 1)
    const externa = formaPino && !pendente && total > 1 && (i === 0 || i === total - 1)
    if (externa) d += ` ${i === 0 ? pino.esquerda : pino.direita}`
    return { d, cor: TOM[origem.tom], pendente, formaPino: externa, ordem: i }
  })

  // As de dentro primeiro; a da direita por último, para a ponta ficar coral como na logo.
  const peso = (rota: Rota) => (rota.formaPino ? (rota.ordem === 0 ? 1 : 2) : 0)
  const desenho = [...rotas].sort((a, b) => peso(a) - peso(b))

  return { rotas: desenho, xs, pino, formaPino: formaPino && rotas.some((r) => r.formaPino) }
}
