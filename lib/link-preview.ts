import { bodyText, safeFetch } from './safe-fetch'

// Lê um link colado (Instagram, TikTok, Google Maps, YouTube ou um site qualquer)
// e devolve o que der para aproveitar: nome sugerido, foto e ponto no mapa.
// Quando o site não deixa ler, devolve só o link; a pessoa digita o nome.

export type LinkSource = 'instagram' | 'tiktok' | 'maps' | 'youtube' | 'site'

export type LinkPreview = {
  url: string
  source: LinkSource
  siteName: string
  title: string | null
  imageUrl: string | null
  lat: number | null
  lng: number | null
}

// ---------------------------------------------------------------------------
// Partes puras (testadas sem rede)

/** Acha o primeiro link num texto ("Olha isso https://vm.tiktok.com/abc/ 😍"). */
export function extractUrl(text: string): string | null {
  const trimmed = text.trim()
  const withScheme = trimmed.match(/https?:\/\/[^\s<>"'`]+/i)?.[0]
  const bare = withScheme
    ? null
    : trimmed.match(/(?:^|\s)((?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/[^\s<>"'`]*)?)/i)?.[1]
  const candidate = (withScheme ?? (bare ? `https://${bare}` : null))?.replace(/[)\].,;:!?»”"']+$/, '')
  if (!candidate) return null
  try {
    const url = new URL(candidate)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    if (!url.hostname.includes('.')) return null
    return url.toString()
  } catch {
    return null
  }
}

function bareHost(url: URL): string {
  return url.hostname.toLowerCase().replace(/^(www|m|mobile)\./, '')
}

export function detectSource(url: URL): LinkSource {
  const host = bareHost(url)
  if (host === 'instagram.com' || host === 'instagr.am') return 'instagram'
  if (host === 'tiktok.com' || host.endsWith('.tiktok.com')) return 'tiktok'
  if (host === 'youtube.com' || host === 'youtu.be' || host === 'music.youtube.com') return 'youtube'
  if (host === 'maps.app.goo.gl') return 'maps'
  if (host === 'goo.gl' && url.pathname.startsWith('/maps')) return 'maps'
  if (/^maps\.google\.[a-z.]+$/.test(host)) return 'maps'
  if (/^google\.[a-z.]+$/.test(host) && url.pathname.startsWith('/maps')) return 'maps'
  return 'site'
}

export function defaultSiteName(source: LinkSource, url: URL): string {
  if (source === 'instagram') return 'Instagram'
  if (source === 'tiktok') return 'TikTok'
  if (source === 'maps') return 'Google Maps'
  if (source === 'youtube') return 'YouTube'
  return bareHost(url)
}

function validPoint(lat: number, lng: number): boolean {
  return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0)
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

/** Nome e coordenadas de um link do Google Maps já aberto (sem o encurtador). */
export function parseMapsUrl(url: URL): { name: string | null; lat: number | null; lng: number | null } {
  const href = safeDecode(url.href)
  let name: string | null = null
  let lat: number | null = null
  let lng: number | null = null

  const place = url.pathname.match(/\/maps\/place\/([^/]+)/)?.[1]
  if (place) name = safeDecode(place.replace(/\+/g, ' ')).trim()

  const pin = href.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/)
  const view = href.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/)
  const query = url.searchParams.get('q') ?? url.searchParams.get('query') ?? url.searchParams.get('ll')
  const queryPoint = query?.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/)

  for (const match of [pin, queryPoint, view]) {
    if (match && validPoint(Number(match[1]), Number(match[2]))) {
      lat = Number(match[1])
      lng = Number(match[2])
      break
    }
  }
  if (!name && query && !queryPoint) name = query.replace(/\+/g, ' ').trim()
  if (name && /^-?\d+(?:\.\d+)?\s*,\s*-?\d+(?:\.\d+)?$/.test(name)) name = null
  return { name: name || null, lat, lng }
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'" }

export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+|#39);/gi, (whole, code: string) => {
    const lower = code.toLowerCase()
    if (lower.startsWith('#x')) return String.fromCodePoint(parseInt(lower.slice(2), 16))
    if (lower.startsWith('#')) return String.fromCodePoint(Number(lower.slice(1)))
    return ENTITIES[lower] ?? whole
  })
}

export type PageMeta = {
  title: string | null
  description: string | null
  image: string | null
  siteName: string | null
  lat: number | null
  lng: number | null
}

/** Lê as etiquetas Open Graph e Twitter (e o <title>) de um HTML. */
export function parseMeta(html: string, baseUrl: string): PageMeta {
  const tags: Record<string, string> = {}
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    const attrs: Record<string, string> = {}
    for (const attr of tag.matchAll(/([a-zA-Z_:-]+)\s*=\s*("([^"]*)"|'([^']*)'|([^\s"'>]+))/g)) {
      attrs[attr[1].toLowerCase()] = attr[3] ?? attr[4] ?? attr[5] ?? ''
    }
    const key = (attrs.property ?? attrs.name ?? attrs.itemprop ?? '').toLowerCase()
    if (key && attrs.content !== undefined && !(key in tags)) tags[key] = decodeEntities(attrs.content).trim()
  }
  const titleTag = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]
  const pick = (...keys: string[]) => keys.map((key) => tags[key]).find((value) => value) ?? null

  let image = pick('og:image:secure_url', 'og:image', 'og:image:url', 'twitter:image', 'twitter:image:src', 'image')
  if (image) {
    try {
      const absolute = new URL(image, baseUrl)
      image = absolute.protocol === 'https:' || absolute.protocol === 'http:' ? absolute.toString() : null
    } catch {
      image = null
    }
  }
  const lat = Number(pick('place:location:latitude', 'og:latitude'))
  const lng = Number(pick('place:location:longitude', 'og:longitude'))
  const point = pick('place:location:latitude', 'og:latitude') && validPoint(lat, lng)

  return {
    title: pick('og:title', 'twitter:title') ?? (titleTag ? decodeEntities(titleTag).replace(/\s+/g, ' ').trim() || null : null),
    description: pick('og:description', 'twitter:description', 'description'),
    image,
    siteName: pick('og:site_name', 'application-name'),
    lat: point ? lat : null,
    lng: point ? lng : null,
  }
}

function shorten(text: string, max = 90): string {
  if (text.length <= max) return text
  const cut = text.slice(0, max)
  const space = cut.lastIndexOf(' ')
  return `${(space > 40 ? cut.slice(0, space) : cut).replace(/[\s,.;:–-]+$/, '')}…`
}

// Telas de login, de "prove que não é robô" e de erro. Nada nelas fala do lugar,
// então título e foto dessas páginas são descartados.
const WALL_WORDS =
  'entrar|login|log in|sign in|sign up|iniciar sess[aã]o|fa[cç]a (?:o )?login|acesse sua conta|cadastre-se|' +
  'access denied|acesso negado|just a moment|attention required|forbidden|403 forbidden|404 not found|not found|' +
  'page not found|p[aá]gina n[aã]o encontrada|error|erro|instagram|tiktok|google maps|youtube'
const WALL_TITLE = new RegExp(`^(?:${WALL_WORDS})[\\s.!…]*(?:[|·•–—-].*)?$`, 'i')
// Pedaços de título que nunca são o nome do lugar ("Home | Pousada Tal").
const FILLER_PART = /^(?:home|in[ií]cio|p[aá]gina inicial|bem[- ]vindos?|welcome|site oficial|official site)$/i

/** A página é um login, um bloqueio ou um erro, e não o conteúdo do link. */
export function isWallPage(title: string | null, finalUrl: string): boolean {
  let path = ''
  try {
    path = new URL(finalUrl).pathname
  } catch {}
  if (/\/(?:accounts\/)?(?:login|signin|sign-in|entrar|challenge)(?:\/|$)/i.test(path)) return true
  return title ? WALL_TITLE.test(title.replace(/\s+/g, ' ').trim()) : false
}

/** Tira dos títulos o que não é o nome do lugar ("X on Instagram: …", "X | Site"). */
export function cleanTitle(source: LinkSource, title: string | null, siteName?: string | null): string | null {
  if (!title) return null
  let text = title.replace(/\s+/g, ' ').trim()
  if (WALL_TITLE.test(text)) return null

  if (source === 'instagram') {
    text =
      text.match(/^(.+?) (?:on|no) Instagram\b/i)?.[1] ??
      text.match(/^(.+?) \(@[^)]+\)/)?.[1] ??
      text.match(/^(.+?) [|•·] Instagram/i)?.[1] ??
      text
  } else if (source === 'tiktok') {
    text = (text.split(/\n/)[0] ?? text)
      .replace(/(^|\s)[#@][^\s#@]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
  } else if (source === 'site') {
    // "Pousada Tal | Trancoso | Bahia" → o primeiro pedaço que não é o nome do site
    // nem "Home"; quando só sobra o nome do site, ele é o nome do lugar.
    const site = siteName?.trim().toLowerCase()
    const parts = text
      .split(/\s+[|·•–—-]\s+/)
      .map((part) => part.trim())
      .filter((part) => part && !FILLER_PART.test(part))
    text = parts.find((part) => part.toLowerCase() !== site) ?? parts[0] ?? ''
  }
  if (source === 'maps') text = text.split(' · ')[0].trim()

  text = text.replace(/^["“”'«»]+|["“”'«»]+$/g, '').trim()
  if (!text || WALL_TITLE.test(text)) return null
  return shorten(text)
}

/** Coordenadas do mapa estático que o Google Maps usa como imagem de prévia. */
export function pointFromStaticMap(image: string | null): { lat: number; lng: number } | null {
  if (!image) return null
  const center = safeDecode(image).match(/(?:center|markers)=[^&]*?(-?\d+\.\d+),\s*(-?\d+\.\d+)/)
  if (!center) return null
  const lat = Number(center[1])
  const lng = Number(center[2])
  return validPoint(lat, lng) ? { lat, lng } : null
}

// ---------------------------------------------------------------------------
// Rede

async function resolveShortLink(url: URL): Promise<URL> {
  const response = await safeFetch(url.toString(), { maxBytes: 0 })
  return new URL(response.url)
}

async function oembed(endpoint: string): Promise<{ title?: string; author_name?: string; thumbnail_url?: string } | null> {
  const response = await safeFetch(endpoint, { accept: 'application/json', maxBytes: 200_000 })
  if (response.status !== 200) return null
  try {
    return JSON.parse(bodyText(response))
  } catch {
    return null
  }
}

/** Lê a página. `wall` diz que veio um login, bloqueio ou erro no lugar do conteúdo. */
async function readPage(url: string): Promise<{ meta: PageMeta; url: string; wall: boolean } | null> {
  const response = await safeFetch(url, { maxBytes: 700_000 })
  if (response.status >= 400 || !/html|xml/.test(response.contentType)) return null
  const meta = parseMeta(bodyText(response), response.url)
  return { meta, url: response.url, wall: isWallPage(meta.title, response.url) }
}

/** Página que dá para aproveitar (nem erro, nem login). */
async function readContent(url: string): Promise<{ meta: PageMeta; url: string } | null> {
  const page = await readPage(url)
  return page && !page.wall ? page : null
}

function withoutQuery(url: URL): string {
  return `${url.origin}${url.pathname}`
}

export async function fetchLinkPreview(input: string): Promise<LinkPreview | null> {
  const raw = extractUrl(input)
  if (!raw) return null
  const original = new URL(raw)
  const source = detectSource(original)
  const empty: LinkPreview = {
    url: raw,
    source,
    siteName: defaultSiteName(source, original),
    title: null,
    imageUrl: null,
    lat: null,
    lng: null,
  }

  try {
    if (source === 'maps') {
      const full = /goo\.gl$/.test(original.hostname) ? await resolveShortLink(original) : original
      let { name, lat, lng } = parseMapsUrl(full)
      if (!name || lat === null) {
        const page = await readPage(full.toString()).catch(() => null)
        name = name ?? cleanTitle('maps', page?.meta.title ?? null)
        const point = pointFromStaticMap(page?.meta.image ?? null)
        if (lat === null && point) ({ lat, lng } = point)
      }
      return { ...empty, title: name, lat, lng }
    }

    if (source === 'tiktok') {
      const full = /^(vm|vt)\./.test(original.hostname) ? await resolveShortLink(original) : original
      const data = await oembed(`https://www.tiktok.com/oembed?url=${encodeURIComponent(withoutQuery(full))}`)
      return {
        ...empty,
        url: withoutQuery(full),
        title: cleanTitle('tiktok', data?.title ?? null) ?? data?.author_name ?? null,
        imageUrl: data?.thumbnail_url ?? null,
      }
    }

    if (source === 'youtube') {
      const data = await oembed(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(raw)}`)
      return { ...empty, title: data?.title ? cleanTitle('youtube', data.title) : null, imageUrl: data?.thumbnail_url ?? null }
    }

    if (source === 'instagram') {
      // Sem truque de robô: se o Instagram pedir login, a pessoa digita o nome.
      const clean = withoutQuery(original)
      const page = await readContent(clean)
      return {
        ...empty,
        url: clean,
        title: cleanTitle('instagram', page?.meta.title ?? null),
        imageUrl: page?.meta.image ?? null,
      }
    }

    const page = await readContent(raw)
    if (!page) return empty
    const siteName = page.meta.siteName ?? empty.siteName
    return {
      ...empty,
      siteName: siteName.slice(0, 80),
      title: cleanTitle('site', page.meta.title, page.meta.siteName),
      imageUrl: page.meta.image,
      lat: page.meta.lat,
      lng: page.meta.lng,
    }
  } catch {
    return empty
  }
}

// ---------------------------------------------------------------------------
// Fotos

const IMAGE_MAX_BYTES = 5 * 1024 * 1024

/** Reconhece a imagem pelos primeiros bytes, sem confiar no cabeçalho do site. */
export function imageType(bytes: Uint8Array): { ext: 'jpg' | 'png' | 'gif' | 'webp' | 'avif'; mime: string } | null {
  const ascii = (start: number, end: number) => String.fromCharCode(...bytes.subarray(start, end))
  if (bytes.length < 12) return null
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { ext: 'jpg', mime: 'image/jpeg' }
  if (bytes[0] === 0x89 && ascii(1, 4) === 'PNG') return { ext: 'png', mime: 'image/png' }
  if (ascii(0, 4) === 'GIF8') return { ext: 'gif', mime: 'image/gif' }
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return { ext: 'webp', mime: 'image/webp' }
  if (ascii(4, 8) === 'ftyp' && /^avi[fs]$/.test(ascii(8, 12))) return { ext: 'avif', mime: 'image/avif' }
  return null
}

export async function downloadImage(
  url: string,
): Promise<{ bytes: Uint8Array<ArrayBuffer>; mime: string; ext: 'jpg' | 'png' | 'gif' | 'webp' | 'avif' } | null> {
  const response = await safeFetch(url, {
    accept: 'image/avif,image/webp,image/png,image/jpeg,image/*;q=0.8',
    maxBytes: IMAGE_MAX_BYTES,
    timeoutMs: 9000,
  })
  if (response.status !== 200 || response.truncated || response.body.length < 512) return null
  const type = imageType(response.body)
  return type ? { bytes: response.body, ...type } : null
}
