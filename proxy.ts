import type { NextRequest } from 'next/server'
import { updateSession } from '@/lib/supabase/proxy'

// Next.js 16: o antigo middleware.ts agora se chama proxy.ts.
export async function proxy(request: NextRequest) {
  return updateSession(request)
}

export const config = {
  matcher: [
    // Tudo, menos arquivos estáticos, ícones e a tarefa diária.
    '/((?!_next/static|_next/image|favicon.ico|icon|apple-icon|manifest.webmanifest|icons/|api/keepalive|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
}
