import { createClient } from '@supabase/supabase-js'
import { supabaseConfigurado, supabaseKey, supabaseUrl } from '@/lib/supabase/env'

// Chamada uma vez por dia pela Vercel (vercel.json) para o Supabase gratuito
// não pausar o projeto entre uma viagem e outra. A função "keepalive" do banco
// faz uma consulta mínima e devolve 1: não expõe nem muda nenhum dado.
// Sem CRON_SECRET cadastrado, aceita só o agendador da Vercel.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  const fromVercelCron = (request.headers.get('user-agent') ?? '').startsWith('vercel-cron/')
  const authorized = secret
    ? request.headers.get('authorization') === `Bearer ${secret}`
    : fromVercelCron
  if (!authorized) return new Response('Não autorizado', { status: 401 })
  if (!supabaseConfigurado()) return Response.json({ ok: false, motivo: 'sem-supabase' }, { status: 503 })

  const supabase = createClient(supabaseUrl(), supabaseKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { error } = await supabase.rpc('keepalive')
  return Response.json({ ok: !error }, { status: error ? 500 : 200 })
}
