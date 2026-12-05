import { getSessionUser } from '@/lib/auth'
import { getBooking } from '@/lib/data'
import { createClient } from '@/lib/supabase/server'
import { isUuid } from '@/lib/validation'

// Abre o PDF ou a foto da reserva. O bucket é privado: o banco confere se a pessoa
// está na viagem e o link assinado vale só por um minuto.
export async function GET(request: Request, { params }: { params: Promise<{ id: string; reservaId: string }> }) {
  const { id, reservaId } = await params
  if (!isUuid(id) || !isUuid(reservaId)) return new Response('Reserva não encontrada.', { status: 404 })
  const user = await getSessionUser()
  if (!user) {
    return Response.redirect(new URL(`/entrar?next=${encodeURIComponent(`/viagens/${id}/reservas`)}`, request.url), 303)
  }

  const booking = await getBooking(reservaId)
  if (!booking || booking.trip_id !== id || !booking.file_path) {
    return new Response('Essa reserva não tem arquivo.', { status: 404 })
  }

  const supabase = await createClient()
  const { data, error } = await supabase.storage.from('reservas').createSignedUrl(booking.file_path, 60)
  if (error || !data?.signedUrl) return new Response('Não deu para abrir o arquivo agora.', { status: 502 })
  return Response.redirect(data.signedUrl, 303)
}
