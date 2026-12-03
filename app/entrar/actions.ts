'use server'

import { redirect } from 'next/navigation'
import type { LoginState } from '@/lib/action-state'
import { requestOrigin } from '@/lib/origin'
import { supabaseConfigurado } from '@/lib/supabase/env'
import { createClient } from '@/lib/supabase/server'
import { safeNextPath } from '@/lib/urls'
import { isEmail } from '@/lib/validation'

const SEM_CONFIGURACAO = 'O login ainda não está ligado neste endereço. Falta cadastrar a chave do Supabase.'

function field(formData: FormData, key: string): string {
  const value = formData.get(key)
  return typeof value === 'string' ? value.trim() : ''
}

export async function signInWithGoogle(formData: FormData): Promise<void> {
  const next = safeNextPath(field(formData, 'next'))
  if (!supabaseConfigurado()) redirect(`/entrar?next=${encodeURIComponent(next)}`)
  const origin = await requestOrigin()
  const supabase = await createClient()

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}`,
      queryParams: { prompt: 'select_account' },
    },
  })

  if (error || !data?.url) redirect(`/entrar?erro=google&next=${encodeURIComponent(next)}`)
  redirect(data.url)
}

export async function sendMagicLink(_state: LoginState, formData: FormData): Promise<LoginState> {
  const email = field(formData, 'email').toLowerCase()
  const next = safeNextPath(field(formData, 'next'))

  if (!isEmail(email)) return { step: 'email', email, error: 'Digite um e-mail válido.' }
  if (!supabaseConfigurado()) return { step: 'email', email, error: SEM_CONFIGURACAO }

  const origin = await requestOrigin()
  const supabase = await createClient()
  // O link do e-mail volta por /auth/callback, que troca o código pela sessão. Assim o
  // login funciona até com o template padrão do Supabase (o único liberado sem SMTP próprio).
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}`,
      shouldCreateUser: true,
    },
  })

  if (error) {
    const tooMany = error.status === 429 || /rate|seconds/i.test(error.message)
    return {
      step: 'email',
      email,
      error: tooMany
        ? 'Muitos pedidos seguidos. Espere um minuto e tente de novo.'
        : 'Não conseguimos enviar o e-mail agora. Tente de novo em instantes.',
    }
  }

  return { step: 'code', email }
}

export async function verifyEmailCode(_state: LoginState, formData: FormData): Promise<LoginState> {
  const email = field(formData, 'email').toLowerCase()
  const token = field(formData, 'token').replace(/\D/g, '')
  const next = safeNextPath(field(formData, 'next'))

  if (!isEmail(email)) return { step: 'email', error: 'Digite seu e-mail de novo.' }
  if (token.length < 6) {
    return { step: 'code', email, error: 'Digite o código de 6 dígitos que veio no e-mail.' }
  }
  if (!supabaseConfigurado()) return { step: 'code', email, error: SEM_CONFIGURACAO }

  const supabase = await createClient()
  const { error } = await supabase.auth.verifyOtp({ email, token, type: 'email' })
  if (error) {
    return { step: 'code', email, error: 'Código errado ou vencido. Confira ou peça um novo.' }
  }

  redirect(next)
}
