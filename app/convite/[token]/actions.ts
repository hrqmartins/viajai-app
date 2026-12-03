'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import type { ActionState } from '@/lib/action-state'
import { requireUser } from '@/lib/auth'
import { friendlyError } from '@/lib/errors'
import { createClient } from '@/lib/supabase/server'
import { isInviteToken } from '@/lib/validation'

export async function acceptInvite(token: string, _state: ActionState, _formData: FormData): Promise<ActionState> {
  if (!isInviteToken(token)) return { error: friendlyError({ message: 'invite_not_found' }) }
  await requireUser(`/convite/${token}`)

  const supabase = await createClient()
  const { data, error } = await supabase.rpc('accept_invite', { p_token: token })
  if (error || typeof data !== 'string') return { error: friendlyError(error) }

  revalidatePath('/viagens')
  redirect(`/viagens/${data}/lugares`)
}
