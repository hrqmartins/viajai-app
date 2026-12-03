'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import type { ActionState } from '@/lib/action-state'
import { requireUser } from '@/lib/auth'
import { friendlyError } from '@/lib/errors'
import { createClient } from '@/lib/supabase/server'
import { parseProfileForm } from '@/lib/validation'

export async function updateProfile(_state: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser('/perfil')
  const values = {
    display_name: String(formData.get('display_name') ?? ''),
    pix_key: String(formData.get('pix_key') ?? ''),
  }
  const parsed = parseProfileForm(formData)
  if (!parsed.ok) return { error: parsed.error, values }

  const supabase = await createClient()
  const { error } = await supabase
    .from('profiles')
    .update({ display_name: parsed.value.displayName, pix_key: parsed.value.pixKey })
    .eq('id', user.id)
  if (error) return { error: friendlyError(error), values }

  revalidatePath('/', 'layout')
  return {
    ok: 'Perfil salvo.',
    values: { display_name: parsed.value.displayName, pix_key: parsed.value.pixKey ?? '' },
  }
}

export async function signOut(): Promise<void> {
  const supabase = await createClient()
  await supabase.auth.signOut()
  revalidatePath('/', 'layout')
  redirect('/')
}
