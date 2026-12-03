import { ImageResponse } from 'next/og'
import { createClient } from '@supabase/supabase-js'
import { logoSvg, convergenciaSvg, origensDoConvite, svgDataUri } from '@/lib/brand-svg'
import { supabaseConfigurado, supabaseKey, supabaseUrl } from '@/lib/supabase/env'
import { firstName, formatDateRange, todayISO } from '@/lib/trips'
import type { InvitePreview } from '@/lib/types'
import { isInviteToken } from '@/lib/validation'

// A imagem que aparece quando o convite é colado no grupo do WhatsApp:
// o nome da viagem e as rotas do grupo chegando no destino.
export const alt = 'Convite de viagem no Viajaí'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

async function loadPreview(token: string): Promise<InvitePreview | null> {
  if (!isInviteToken(token) || !supabaseConfigurado()) return null
  try {
    const supabase = createClient(supabaseUrl(), supabaseKey(), {
      auth: { persistSession: false, autoRefreshToken: false },
    })
    const { data } = await supabase.rpc('invite_preview', { p_token: token })
    const rows = (data ?? []) as InvitePreview[]
    return rows[0] ?? null
  } catch {
    return null
  }
}

/** Baixa só as letras usadas, em TTF (o formato que o gerador de imagem entende). */
async function googleFont(family: string, weight: number, text: string): Promise<ArrayBuffer | null> {
  try {
    const url = `https://fonts.googleapis.com/css2?family=${family.replace(/ /g, '+')}:wght@${weight}&text=${encodeURIComponent(text)}`
    const css = await (await fetch(url)).text()
    const src = css.match(/src: url\((.+?)\) format\('(?:opentype|truetype)'\)/)?.[1]
    if (!src) return null
    const response = await fetch(src)
    return response.ok ? await response.arrayBuffer() : null
  } catch {
    return null
  }
}

const OCEANO = '#0C3B45'
const NEVOA = '#4E6B71'

export default async function InviteImage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const preview = await loadPreview(token)
  const valid = Boolean(preview?.trip_name && preview.destination)

  const organizer = preview?.organizer_name ? firstName(preview.organizer_name) : null
  const eyebrow = valid && organizer ? `${organizer} chamou você para viajar` : 'Convite de viagem'
  const rawTitle = valid ? (preview!.trip_name as string) : 'Abra o link para ver a viagem'
  const title = rawTitle.length > 60 ? `${rawTitle.slice(0, 58).trimEnd()}…` : rawTitle
  const titleSize = title.length > 40 ? 56 : title.length > 24 ? 66 : 78
  const place = valid ? (preview!.destination as string) : ''
  const dates = valid ? formatDateRange(preview!.start_date, preview!.end_date, todayISO()) : ''
  const routes = convergenciaSvg(origensDoConvite(organizer, valid ? (preview!.member_count ?? 1) : 2))

  const text = `${eyebrow}${title}${place}${dates}`
  const [display, body, bodyBold] = await Promise.all([
    googleFont('Gabarito', 800, title),
    googleFont('Atkinson Hyperlegible Next', 400, text),
    googleFont('Atkinson Hyperlegible Next', 700, text),
  ])
  const fonts = [
    display && { name: 'Gabarito', data: display, weight: 800 as const, style: 'normal' as const },
    body && { name: 'Atkinson', data: body, weight: 400 as const, style: 'normal' as const },
    bodyBold && { name: 'Atkinson', data: bodyBold, weight: 700 as const, style: 'normal' as const },
  ].filter((font): font is NonNullable<typeof font> => Boolean(font))

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          backgroundColor: '#F5F9F8',
          padding: '64px 56px 56px 72px',
          fontFamily: 'Atkinson',
          color: OCEANO,
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', width: 600 }}>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', fontSize: 28, fontWeight: 700, color: '#0B7C78' }}>{eyebrow}</div>
            <div
              style={{
                display: 'flex',
                marginTop: 18,
                fontFamily: 'Gabarito',
                fontWeight: 800,
                fontSize: titleSize,
                lineHeight: 1.04,
                letterSpacing: -1.5,
              }}
            >
              {title}
            </div>
            {place ? <div style={{ display: 'flex', marginTop: 22, fontSize: 34 }}>{place}</div> : null}
            {dates ? <div style={{ display: 'flex', marginTop: 6, fontSize: 30, color: NEVOA }}>{dates}</div> : null}
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={svgDataUri(logoSvg())} width={225} height={70} alt="" />
        </div>
        <div style={{ display: 'flex', flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={svgDataUri(routes)} width={470} height={292} alt="" />
        </div>
      </div>
    ),
    { ...size, fonts },
  )
}
