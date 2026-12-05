'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { requireUser } from '@/lib/auth'
import { parseScheduleForm } from '@/lib/itinerary'
import { createClient } from '@/lib/supabase/server'
import { isUuid } from '@/lib/validation'

// Pôr um lugar num dia, mudar o horário ou tirar do roteiro. As regras ficam no banco.
export async function schedulePlace(tripId: string, formData: FormData): Promise<void> {
  if (!isUuid(tripId)) return
  const path = `/viagens/${tripId}/roteiro`
  await requireUser(path)

  const back = formData.get('back')
  const backDay = typeof back === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(back) ? back : null
  const here = backDay ? `${path}?dia=${backDay}` : path

  const input = parseScheduleForm(formData)
  if (!input) redirect(`${here}${backDay ? '&' : '?'}erro=formato`)

  const supabase = await createClient()
  const { error } = await supabase.rpc('schedule_place', {
    p_place_id: input.placeId,
    p_day: input.day,
    p_time: input.time,
  })
  revalidatePath(path)
  revalidatePath(`/viagens/${tripId}/lugares`)
  if (error) {
    const code = ['day_outside_trip', 'trip_without_dates', 'place_not_found'].includes(error.message) ? error.message : 'falhou'
    redirect(`${here}${backDay ? '&' : '?'}erro=${code}`)
  }
  // Mudou a parada de dia: abre o dia novo, onde ela está agora.
  if (input.day && input.day !== backDay) redirect(`${path}?dia=${input.day}`)
}
