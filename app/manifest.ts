import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  // share_target: no Android, com o app instalado, o Viajaí aparece no "Compartilhar"
  // do Instagram e do TikTok e recebe o link do lugar.
  return {
    name: 'Viajaí',
    short_name: 'Viajaí',
    description: 'Planeje a viagem com a família e os amigos num link só.',
    lang: 'pt-BR',
    start_url: '/viagens',
    display: 'standalone',
    background_color: '#f5f9f8',
    theme_color: '#f5f9f8',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    share_target: {
      action: '/compartilhar',
      method: 'GET',
      params: { title: 'title', text: 'text', url: 'url' },
    },
  } as MetadataRoute.Manifest
}
