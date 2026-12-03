import { cache } from 'react'
import { redirect } from 'next/navigation'
import { supabaseConfigurado } from './supabase/env'
import { createClient } from './supabase/server'

export type SessionUser = { id: string; email: string | null }

/**
 * Quem está logado nesta requisição. getClaims() valida o token;
 * nunca use getSession() no servidor para decidir permissão.
 */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  // Sem Supabase configurado ninguém está logado: o site abre e o login avisa o que falta.
  if (!supabaseConfigurado()) return null
  const supabase = await createClient()
  const { data, error } = await supabase.auth.getClaims()
  const claims = data?.claims
  if (error || !claims?.sub) return null
  return {
    id: String(claims.sub),
    email: typeof claims.email === 'string' ? claims.email : null,
  }
})

export async function requireUser(nextPath: string): Promise<SessionUser> {
  const user = await getSessionUser()
  if (!user) redirect(`/entrar?next=${encodeURIComponent(nextPath)}`)
  return user
}
