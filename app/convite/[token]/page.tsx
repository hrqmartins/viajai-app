import type { Metadata } from 'next'
import { InviteScreen } from '@/components/screens/InviteScreen'
import { getSessionUser } from '@/lib/auth'
import { getInvitePreview } from '@/lib/data'
import { supabaseConfigurado } from '@/lib/supabase/env'
import { formatDateRange, todayISO } from '@/lib/trips'
import { isInviteToken } from '@/lib/validation'
import { acceptInvite } from './actions'

type Params = Promise<{ token: string }>

function loadPreview(token: string) {
  return isInviteToken(token) && supabaseConfigurado() ? getInvitePreview(token) : Promise.resolve(null)
}

// Título e descrição que aparecem quando o link é colado no WhatsApp.
export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { token } = await params
  const preview = await loadPreview(token)
  const base: Metadata = { robots: { index: false, follow: false } }

  if (!preview?.trip_name || !preview.destination) {
    return { ...base, title: 'Convite de viagem' }
  }

  const dates = formatDateRange(preview.start_date, preview.end_date, todayISO())
  const description = `${preview.destination} · ${dates}. Toque para entrar na viagem.`
  return {
    ...base,
    title: `Convite: ${preview.trip_name}`,
    description,
    openGraph: { title: `Convite: ${preview.trip_name}`, description, siteName: 'Viajaí', locale: 'pt_BR' },
  }
}

export default async function InvitePage({ params }: { params: Params }) {
  const { token } = await params
  const [preview, user] = await Promise.all([loadPreview(token), getSessionUser()])

  return (
    <InviteScreen
      preview={preview}
      token={token}
      today={todayISO()}
      signedIn={Boolean(user)}
      acceptAction={acceptInvite.bind(null, token)}
    />
  )
}
