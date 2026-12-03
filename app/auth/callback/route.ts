import { NextResponse, type NextRequest } from 'next/server'
import { originFromRequest } from '@/lib/origin'
import { createClient } from '@/lib/supabase/server'
import { safeNextPath } from '@/lib/urls'

// Volta do login com Google: troca o código pela sessão e segue para a página pedida.
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const code = searchParams.get('code')
  const next = safeNextPath(searchParams.get('next'))
  const base = originFromRequest(request)

  if (code) {
    const supabase = await createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error) return NextResponse.redirect(`${base}${next}`)
  }

  return NextResponse.redirect(`${base}/entrar?erro=link&next=${encodeURIComponent(next)}`)
}
