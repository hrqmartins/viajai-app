// As variáveis NEXT_PUBLIC_* precisam aparecer escritas por extenso para o Next.js
// conseguir embuti-las no código que roda no navegador.

function rawUrl(): string | undefined {
  return process.env.NEXT_PUBLIC_SUPABASE_URL || undefined
}

function rawKey(): string | undefined {
  return (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || undefined
  )
}

/** Falso enquanto o endereço ou a chave publicável do Supabase não foram cadastrados. */
export function supabaseConfigurado(): boolean {
  return Boolean(rawUrl() && rawKey())
}

export function supabaseUrl(): string {
  const url = rawUrl()
  if (!url) {
    throw new Error('Falta NEXT_PUBLIC_SUPABASE_URL. Cadastre na Vercel (ou no .env.local) e publique de novo.')
  }
  return url
}

export function supabaseKey(): string {
  const key = rawKey()
  if (!key) {
    throw new Error(
      'Falta NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY. Cadastre na Vercel (ou no .env.local) e publique de novo.',
    )
  }
  return key
}
