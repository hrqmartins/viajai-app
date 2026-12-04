// Pix Copia e Cola: o "BR Code" estático do Banco Central (padrão EMV), com o valor
// já preenchido. Quem paga cola no app do banco, confere o nome e confirma.

export type PixKeyKind = 'email' | 'cpf' | 'cnpj' | 'telefone' | 'aleatoria'
export type PixKey = { kind: PixKeyKind; value: string }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
// DDD (dois dígitos de 1 a 9) + celular com nove dígitos começando por 9.
const MOBILE = /^[1-9]{2}9\d{8}$/

function validCpf(digits: string): boolean {
  if (!/^\d{11}$/.test(digits) || /^(\d)\1{10}$/.test(digits)) return false
  const check = (length: number) => {
    let sum = 0
    for (let i = 0; i < length; i += 1) sum += Number(digits[i]) * (length + 1 - i)
    const rest = (sum * 10) % 11
    return rest === 10 ? 0 : rest
  }
  return check(9) === Number(digits[9]) && check(10) === Number(digits[10])
}

function validCnpj(digits: string): boolean {
  if (!/^\d{14}$/.test(digits) || /^(\d)\1{13}$/.test(digits)) return false
  const check = (length: number) => {
    const weights = length === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
    let sum = 0
    for (let i = 0; i < length; i += 1) sum += Number(digits[i]) * weights[i]
    const rest = sum % 11
    return rest < 2 ? 0 : 11 - rest
  }
  return check(12) === Number(digits[12]) && check(13) === Number(digits[13])
}

/**
 * Descobre o tipo da chave e escreve no formato que o Pix espera.
 * Devolve null quando não dá para ter certeza: um número de 11 dígitos que é
 * CPF válido e também parece celular só vira Pix Copia e Cola se vier formatado
 * ("123.456.789-09" ou "(71) 99876-5432"). Errar a chave é mandar dinheiro para outra pessoa.
 */
export function classifyPixKey(raw: string): PixKey | null {
  const text = raw.trim()
  if (!text || text.length > 77 || /[^\x20-\x7e]/.test(text)) return null

  if (text.includes('@')) return EMAIL.test(text) ? { kind: 'email', value: text.toLowerCase() } : null
  if (UUID.test(text)) return { kind: 'aleatoria', value: text.toLowerCase() }
  if (!/^\+?[\d\s.()/-]+$/.test(text)) return null

  const digits = text.replace(/\D/g, '')
  if (text.startsWith('+')) {
    return /^55\d{11}$/.test(digits) && MOBILE.test(digits.slice(2)) ? { kind: 'telefone', value: `+${digits}` } : null
  }
  if (digits.length === 14) return validCnpj(digits) ? { kind: 'cnpj', value: digits } : null
  if (digits.length === 13 && digits.startsWith('55') && MOBILE.test(digits.slice(2))) {
    return { kind: 'telefone', value: `+${digits}` }
  }
  if (digits.length === 11) {
    const cpf = validCpf(digits)
    const phone = MOBILE.test(digits)
    const writtenAsCpf = /^\d{3}\.\d{3}\.\d{3}-\d{2}$/.test(text)
    const writtenAsPhone = /[()]/.test(text) || /^\d{2}\s+9/.test(text)
    if (cpf && (writtenAsCpf || !phone)) return { kind: 'cpf', value: digits }
    if (phone && (writtenAsPhone || !cpf)) return { kind: 'telefone', value: `+55${digits}` }
  }
  return null
}

/** CRC16-CCITT (polinômio 0x1021, início 0xFFFF), o dígito verificador do BR Code. */
export function crc16(text: string): string {
  let crc = 0xffff
  for (let i = 0; i < text.length; i += 1) {
    crc ^= text.charCodeAt(i) << 8
    for (let bit = 0; bit < 8; bit += 1) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0')
}

function field(id: string, value: string): string {
  return `${id}${String(value.length).padStart(2, '0')}${value}`
}

/** Nome e cidade só com letras e números sem acento, como o padrão pede. */
function plainText(text: string, max: number): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)
    .trim()
}

/** Pix Copia e Cola com valor. O banco de quem paga mostra o nome real de quem recebe. */
export function pixCopiaECola({
  key,
  name,
  amountCents,
  city = 'BRASIL',
}: {
  key: PixKey
  name: string
  amountCents: number
  city?: string
}): string {
  const cents = Math.trunc(amountCents)
  const amount = `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, '0')}`
  const payload =
    field('00', '01') +
    field('26', field('00', 'br.gov.bcb.pix') + field('01', key.value)) +
    field('52', '0000') +
    field('53', '986') +
    field('54', amount) +
    field('58', 'BR') +
    field('59', plainText(name, 25) || 'VIAJAI') +
    field('60', plainText(city, 15) || 'BRASIL') +
    field('62', field('05', '***')) +
    '6304'
  return payload + crc16(payload)
}
