'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import type { ActionState } from '@/lib/action-state'
import { requireUser } from '@/lib/auth'
import { friendlyError } from '@/lib/errors'
import { createClient } from '@/lib/supabase/server'
import { isUuid } from '@/lib/validation'

// Todas as regras (quem pode, último organizador, limite de pessoas) ficam no banco.
// Aqui só validamos o formato e traduzimos os erros.

function peoplePath(tripId: string) {
  return `/viagens/${tripId}/pessoas`
}

function targetUser(formData: FormData): string | null {
  const value = formData.get('user_id')
  return isUuid(value) ? value : null
}

export async function createInvite(tripId: string, _state: ActionState, _formData: FormData): Promise<ActionState> {
  if (!isUuid(tripId)) return { error: 'Viagem não encontrada.' }
  await requireUser(peoplePath(tripId))
  const supabase = await createClient()
  const { error } = await supabase.rpc('create_invite', { p_trip_id: tripId })
  if (error) return { error: friendlyError(error) }
  revalidatePath(peoplePath(tripId))
  return { ok: 'Link novo pronto. O anterior parou de funcionar.' }
}

export async function revokeInvite(tripId: string, _state: ActionState, _formData: FormData): Promise<ActionState> {
  if (!isUuid(tripId)) return { error: 'Viagem não encontrada.' }
  await requireUser(peoplePath(tripId))
  const supabase = await createClient()
  const { error } = await supabase.rpc('revoke_invites', { p_trip_id: tripId })
  if (error) return { error: friendlyError(error) }
  revalidatePath(peoplePath(tripId))
  return { ok: 'Link desativado. Ninguém mais entra por ele.' }
}

export async function removeMember(tripId: string, _state: ActionState, formData: FormData): Promise<ActionState> {
  const userId = targetUser(formData)
  if (!isUuid(tripId) || !userId) return { error: 'Pessoa não encontrada.' }
  await requireUser(peoplePath(tripId))
  const supabase = await createClient()
  const { error } = await supabase.rpc('remove_member', { p_trip_id: tripId, p_user_id: userId })
  if (error) return { error: friendlyError(error) }
  revalidatePath(`/viagens/${tripId}`, 'layout')
  return null
}

export async function setMemberRole(tripId: string, _state: ActionState, formData: FormData): Promise<ActionState> {
  const userId = targetUser(formData)
  const role = formData.get('role') === 'organizador' ? 'organizador' : 'participante'
  if (!isUuid(tripId) || !userId) return { error: 'Pessoa não encontrada.' }
  await requireUser(peoplePath(tripId))
  const supabase = await createClient()
  const { error } = await supabase.rpc('set_member_role', {
    p_trip_id: tripId,
    p_user_id: userId,
    p_role: role,
  })
  if (error) return { error: friendlyError(error) }
  revalidatePath(`/viagens/${tripId}`, 'layout')
  return null
}

export async function leaveTrip(tripId: string, _state: ActionState, _formData: FormData): Promise<ActionState> {
  if (!isUuid(tripId)) return { error: 'Viagem não encontrada.' }
  await requireUser(peoplePath(tripId))
  const supabase = await createClient()
  const { error } = await supabase.rpc('leave_trip', { p_trip_id: tripId })
  if (error) return { error: friendlyError(error) }
  revalidatePath('/viagens')
  redirect('/viagens')
}
