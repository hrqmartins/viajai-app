'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'

/** Foto da prévia do link. Se o site não deixar baixar, mostra o `fallback` no lugar. */
export function PreviewPhoto({ src, fallback }: { src: string; fallback: ReactNode }) {
  const ref = useRef<HTMLImageElement | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    // A foto pode ter falhado antes de a página ficar interativa.
    const image = ref.current
    if (image && image.complete && image.naturalWidth === 0) setFailed(true)
  }, [])

  if (failed) return <>{fallback}</>
  return (
    // Prévia pelo nosso servidor: Instagram e TikTok não deixam outros sites mostrarem a foto.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={ref}
      src={src}
      alt=""
      onError={() => setFailed(true)}
      className="aspect-[16/10] w-full bg-espuma object-cover"
    />
  )
}
