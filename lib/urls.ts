/**
 * Aceita só caminhos internos para redirecionar depois do login.
 * URLs absolutas (vindas do template de e-mail) viram só o caminho,
 * então ninguém consegue mandar o usuário para outro site.
 */
export function safeNextPath(raw: string | null | undefined, fallback = '/viagens'): string {
  if (!raw) return fallback
  let value = raw.trim()

  if (/^https?:\/\//i.test(value)) {
    try {
      const url = new URL(value)
      value = url.pathname + url.search
    } catch {
      return fallback
    }
  }

  if (!value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return fallback
  if (value.startsWith('/auth/') || value === '/entrar' || value.startsWith('/entrar?')) return fallback
  if (/[\u0000-\u001f]/.test(value)) return fallback
  return value
}

export function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

/** Mostra o link sem "https://" e corta o meio do token. */
export function prettyUrl(url: string): string {
  const withoutProtocol = url.replace(/^https?:\/\//, '')
  return withoutProtocol.length > 46
    ? `${withoutProtocol.slice(0, 34)}…${withoutProtocol.slice(-6)}`
    : withoutProtocol
}

export function whatsappShareUrl(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`
}
