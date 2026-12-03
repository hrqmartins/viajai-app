import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { LoginScreen } from '@/components/screens/LoginScreen'
import { getSessionUser } from '@/lib/auth'
import { supabaseConfigurado } from '@/lib/supabase/env'
import { firstParam, safeNextPath } from '@/lib/urls'
import { sendMagicLink, signInWithGoogle, verifyEmailCode } from './actions'

export const metadata: Metadata = { title: 'Entrar' }

const NOTICES: Record<string, string> = {
  link: 'Esse link de acesso não funcionou ou já foi usado. Peça um novo abaixo.',
  google: 'Não conseguimos abrir o login do Google. Tente de novo ou use seu e-mail.',
  config:
    'O login ainda não está ligado neste endereço: falta cadastrar a chave publicável do Supabase na Vercel.',
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[]; erro?: string | string[] }>
}) {
  const params = await searchParams
  const next = safeNextPath(firstParam(params.next))

  if (await getSessionUser()) redirect(next)

  const error = supabaseConfigurado() ? firstParam(params.erro) : 'config'
  return (
    <LoginScreen
      next={next}
      notice={error ? (NOTICES[error] ?? null) : null}
      googleAction={signInWithGoogle}
      sendAction={sendMagicLink}
      verifyAction={verifyEmailCode}
    />
  )
}
