import type { EmailOtpType } from '@supabase/supabase-js'
import { NextResponse, type NextRequest } from 'next/server'
import { originFromRequest } from '@/lib/origin'
import { createClient } from '@/lib/supabase/server'
import { safeNextPath } from '@/lib/urls'

const OTP_TYPES: EmailOtpType[] = ['email', 'magiclink', 'signup', 'invite', 'recovery', 'email_change']

/** O template manda {{ .RedirectTo }}, que aponta para /auth/callback?next=...: usa o destino de dentro. */
function innerNext(raw: string | null): string | null {
  if (!raw) return raw
  try {
    const url = new URL(raw)
    if (url.pathname === '/auth/callback') return url.searchParams.get('next')
  } catch {
    // Não era URL completa: segue como caminho.
  }
  return raw
}

// Link do e-mail com o template próprio (supabase/templates/magic_link.html).
// Funciona mesmo se a pessoa abrir o e-mail em outro aparelho ou navegador.
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const tokenHash = searchParams.get('token_hash')
  const type = searchParams.get('type') as EmailOtpType | null
  const next = safeNextPath(innerNext(searchParams.get('next')))
  const base = originFromRequest(request)

  if (tokenHash && type && OTP_TYPES.includes(type)) {
    const supabase = await createClient()
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash })
    if (!error) return NextResponse.redirect(`${base}${next}`)
  }

  return NextResponse.redirect(`${base}/entrar?erro=link&next=${encodeURIComponent(next)}`)
}
