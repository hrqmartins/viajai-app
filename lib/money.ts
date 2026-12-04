// Dinheiro sempre em centavos inteiros, nunca em número quebrado.

/** Maior valor de um gasto ou acerto: R$ 1.000.000,00 (igual ao limite do banco). */
export const MAX_CENTS = 100_000_000

const NBSP = ' '

/** 123456 → "1.234,56" (sem o sinal). */
export function formatAmount(cents: number): string {
  const abs = Math.abs(Math.trunc(cents))
  const reais = Math.floor(abs / 100)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  const centavos = String(abs % 100).padStart(2, '0')
  return `${reais},${centavos}`
}

/** 123456 → "R$ 1.234,56". Negativos ganham o sinal de menos na frente. */
export function formatBRL(cents: number): string {
  return `${cents < 0 ? '−' : ''}R$${NBSP}${formatAmount(cents)}`
}

/** Valor para preencher o campo de novo: 12050 → "120,50"; 12000 → "120". */
export function amountInputValue(cents: number): string {
  const text = formatAmount(cents).replace(/\./g, '')
  return text.endsWith(',00') ? text.slice(0, -3) : text
}

function validGroups(integer: string, separator: string): boolean {
  const groups = integer.split(separator)
  return groups[0].length >= 1 && groups[0].length <= 3 && groups.slice(1).every((group) => group.length === 3)
}

/**
 * Lê o que a pessoa digitou e devolve centavos, ou null se não der para entender.
 * Aceita "120", "120,50", "1.234,56", "1234.56", "1,234.56" e "R$ 12,5".
 * Com um separador só seguido de 3 dígitos ("1.500"), lê como milhar, como no Brasil.
 */
export function parseMoney(input: string): number | null {
  const text = input.replace(/[\s ]/g, '').replace(/^R\$/i, '')
  if (!/^[\d.,]+$/.test(text) || !/\d/.test(text)) return null

  const lastDot = text.lastIndexOf('.')
  const lastComma = text.lastIndexOf(',')
  let integer = text
  let decimals = ''

  if (lastDot >= 0 && lastComma >= 0) {
    // Os dois aparecem: o último é o decimal, o outro separa os milhares.
    const decimalSep = lastDot > lastComma ? '.' : ','
    const thousandSep = decimalSep === '.' ? ',' : '.'
    const parts = text.split(decimalSep)
    if (parts.length !== 2) return null
    if (!validGroups(parts[0], thousandSep)) return null
    integer = parts[0].split(thousandSep).join('')
    decimals = parts[1]
  } else if (lastDot >= 0 || lastComma >= 0) {
    const separator = lastDot >= 0 ? '.' : ','
    const parts = text.split(separator)
    if (parts.length > 2) {
      if (!validGroups(text, separator)) return null
      integer = parts.join('')
    } else if (parts[1].length === 3) {
      // "1.500" é mil e quinhentos; "1234.500" e "0.500" não fazem sentido como dinheiro.
      if (!/^[1-9]\d{0,2}$/.test(parts[0])) return null
      integer = parts.join('')
    } else {
      integer = parts[0]
      decimals = parts[1]
    }
  }

  if (integer === '') integer = '0'
  if (!/^\d+$/.test(integer) || !/^\d{0,2}$/.test(decimals) || integer.length > 9) return null
  return Number(integer) * 100 + Number(decimals.padEnd(2, '0'))
}

/**
 * Divide igualmente, como o banco faz: os centavos que sobram vão um a um,
 * começando por quem pagou e depois na ordem do id.
 */
export function splitEvenly(amountCents: number, userIds: string[], payerId?: string | null): Record<string, number> {
  const result: Record<string, number> = {}
  const count = userIds.length
  if (count === 0) return result
  const safe = Math.max(0, Math.trunc(amountCents))
  const base = Math.floor(safe / count)
  let rest = safe - base * count
  const ordered = [...userIds].sort((a, b) => {
    if (a === payerId) return -1
    if (b === payerId) return 1
    return a < b ? -1 : a > b ? 1 : 0
  })
  for (const id of ordered) {
    result[id] = base + (rest > 0 ? 1 : 0)
    if (rest > 0) rest -= 1
  }
  return result
}
