import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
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
  }
}
