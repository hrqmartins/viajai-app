import { createBrowserClient } from '@supabase/ssr'
import { supabaseKey, supabaseUrl } from './env'

/** Cliente do Supabase para componentes do navegador (tempo real, a partir da Fase 2). */
export function createClient() {
  return createBrowserClient(supabaseUrl(), supabaseKey())
}
