import { getSessionUser } from '@/lib/auth'
import { downloadImage } from '@/lib/link-preview'

// Mostra a foto da prévia de um link (Instagram e TikTok não deixam outros sites
// exibirem). Só para quem está logado, e com as mesmas travas da busca de links.
export async function GET(request: Request) {
  const user = await getSessionUser()
  if (!user) return new Response('Entre no Viajaí para ver a prévia.', { status: 401 })

  const url = new URL(request.url).searchParams.get('url') ?? ''
  if (!/^https?:\/\//i.test(url) || url.length > 2000) {
    return new Response('Link de imagem inválido.', { status: 400 })
  }

  const image = await downloadImage(url).catch(() => null)
  if (!image) return new Response('Imagem indisponível.', { status: 404 })

  return new Response(image.bytes, {
    headers: {
      'content-type': image.mime,
      'cache-control': 'private, max-age=3600',
      'content-security-policy': "default-src 'none'",
      'x-content-type-options': 'nosniff',
    },
  })
}
