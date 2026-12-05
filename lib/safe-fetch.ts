import { lookup } from 'node:dns/promises'
import { isIP } from 'node:net'

// Busca links colados pelas pessoas sem abrir porta para a rede interna:
// só http/https nas portas padrão, nada que resolva para endereço privado,
// redirecionamentos conferidos um a um, tempo e tamanho limitados.

export class BlockedUrlError extends Error {}

/** Endereços que um link da internet nunca deveria alcançar. */
export function isPrivateAddress(ip: string): boolean {
  const version = isIP(ip)
  if (version === 4) {
    const [a, b, c] = ip.split('.').map(Number)
    if (a === 0 || a === 10 || a === 127) return true
    if (a === 100 && b >= 64 && b <= 127) return true // CGNAT
    if (a === 169 && b === 254) return true // link-local e metadados de nuvem
    if (a === 172 && b >= 16 && b <= 31) return true
    if (a === 192 && b === 168) return true
    if (a === 192 && b === 0 && (c === 0 || c === 2)) return true // 192.0.0.0/24 e TEST-NET-1
    if (a === 198 && (b === 18 || b === 19)) return true // testes de rede
    if (a === 198 && b === 51 && c === 100) return true // TEST-NET-2
    if (a === 203 && b === 0 && c === 113) return true // TEST-NET-3
    return a >= 224 // multicast e reservados
  }
  if (version === 6) {
    const value = ip.toLowerCase()
    if (value === '::' || value === '::1') return true
    const mapped = value.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/)
    if (mapped) return isPrivateAddress(mapped[1])
    if (value.startsWith('::ffff:') || value.startsWith('64:ff9b:') || value.startsWith('2001:db8')) return true
    const first = parseInt(value.split(':')[0] || '0', 16)
    if ((first & 0xfe00) === 0xfc00) return true // fc00::/7
    if ((first & 0xffc0) === 0xfe80) return true // fe80::/10
    return (first & 0xff00) === 0xff00 // multicast
  }
  return true
}

export async function assertPublicUrl(url: URL): Promise<void> {
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new BlockedUrlError('protocolo')
  if (url.username || url.password) throw new BlockedUrlError('credenciais')
  if (url.port && url.port !== '80' && url.port !== '443') throw new BlockedUrlError('porta')
  const host = url.hostname.replace(/^\[|\]$/g, '').toLowerCase()
  if (!host || host === 'localhost' || /\.(localhost|local|internal|lan|home)$/.test(host)) {
    throw new BlockedUrlError('host')
  }
  if (isIP(host)) {
    if (isPrivateAddress(host)) throw new BlockedUrlError('endereço')
    return
  }
  const addresses = await lookup(host, { all: true, verbatim: true })
  if (addresses.length === 0 || addresses.some((entry) => isPrivateAddress(entry.address))) {
    throw new BlockedUrlError('endereço')
  }
}

export type SafeResponse = {
  url: string
  status: number
  contentType: string
  body: Uint8Array<ArrayBuffer>
  /** O corpo passou do limite e foi cortado. */
  truncated: boolean
}

async function readLimited(
  response: Response,
  maxBytes: number,
): Promise<{ body: Uint8Array<ArrayBuffer>; truncated: boolean }> {
  if (!response.body || maxBytes <= 0) {
    await response.body?.cancel().catch(() => {})
    return { body: new Uint8Array(0), truncated: false }
  }
  const reader = response.body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  let truncated = false
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    const room = maxBytes - total
    if (value.byteLength > room) {
      chunks.push(value.subarray(0, room))
      total += room
      truncated = true
      await reader.cancel().catch(() => {})
      break
    }
    chunks.push(value)
    total += value.byteLength
  }
  const body = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    body.set(chunk, offset)
    offset += chunk.byteLength
  }
  return { body, truncated }
}

// O app se apresenta como ele mesmo, com endereço, como fazem as prévias de link
// do WhatsApp e do Slack. Site que não quiser ser lido responde com erro e a
// pessoa digita o nome do lugar.
const FETCH_UA = 'Mozilla/5.0 (compatible; ViajaiBot/1.0; +https://viajai-sigma.vercel.app)'

export async function safeFetch(
  input: string,
  {
    accept = 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
    userAgent = FETCH_UA,
    maxBytes = 800_000,
    timeoutMs = 7000,
    maxRedirects = 5,
  }: { accept?: string; userAgent?: string; maxBytes?: number; timeoutMs?: number; maxRedirects?: number } = {},
): Promise<SafeResponse> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    let current = new URL(input)
    for (let hop = 0; hop <= maxRedirects; hop += 1) {
      await assertPublicUrl(current)
      const response = await fetch(current, {
        redirect: 'manual',
        signal: controller.signal,
        headers: { accept, 'user-agent': userAgent, 'accept-language': 'pt-BR,pt;q=0.9,en;q=0.6' },
      })
      const location = response.headers.get('location')
      if (response.status >= 300 && response.status < 400 && location) {
        await response.body?.cancel().catch(() => {})
        current = new URL(location, current)
        continue
      }
      const { body, truncated } = await readLimited(response, maxBytes)
      return {
        url: current.toString(),
        status: response.status,
        contentType: (response.headers.get('content-type') ?? '').toLowerCase(),
        body,
        truncated,
      }
    }
    throw new BlockedUrlError('redirecionamentos demais')
  } finally {
    clearTimeout(timer)
  }
}

/** Texto do corpo, respeitando o charset do cabeçalho (UTF-8 se não disser). */
export function bodyText(response: SafeResponse): string {
  const charset = response.contentType.match(/charset=([\w-]+)/)?.[1] ?? 'utf-8'
  try {
    return new TextDecoder(charset).decode(response.body)
  } catch {
    return new TextDecoder('utf-8').decode(response.body)
  }
}
