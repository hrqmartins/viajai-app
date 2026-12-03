import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { supabaseConfigurado, supabaseKey, supabaseUrl } from './env'

const PROTECTED_PREFIXES = ['/viagens', '/perfil']

function isProtected(pathname: string): boolean {
  return PROTECTED_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))
}

/**
 * Renova o token de login a cada requisição e manda para /entrar quem tenta
 * abrir uma página protegida sem estar logado.
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request })
  if (!supabaseConfigurado()) return response

  const supabase = createServerClient(supabaseUrl(), supabaseKey(), {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet, headers?: Record<string, string>) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value)
        response = NextResponse.next({ request })
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options)
        }
        if (headers) {
          for (const [key, value] of Object.entries(headers)) response.headers.set(key, value)
        }
      },
    },
  })

  // Não coloque código entre createServerClient e getClaims: a renovação da
  // sessão depende dessa chamada.
  const { data } = await supabase.auth.getClaims()
  const signedIn = Boolean(data?.claims?.sub)

  if (!signedIn && isProtected(request.nextUrl.pathname)) {
    const url = request.nextUrl.clone()
    url.pathname = '/entrar'
    url.search = ''
    url.searchParams.set('next', request.nextUrl.pathname + request.nextUrl.search)
    const redirect = NextResponse.redirect(url)
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie)
    return redirect
  }

  return response
}
