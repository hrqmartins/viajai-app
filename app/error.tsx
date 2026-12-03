'use client'

import { useEffect } from 'react'
import { buttonClass } from '@/lib/ui'

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5">
      <h1 className="titulo-pagina">Algo falhou ao carregar</h1>
      <p className="mt-3 text-[17px] leading-relaxed text-nevoa">
        Pode ter sido a internet. Tente de novo; se continuar, volte daqui a pouco.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <button type="button" onClick={reset} className={buttonClass('primary')}>
          Tentar de novo
        </button>
        <a href="/viagens" className={buttonClass('ghost', '', 'md')}>
          Suas viagens
        </a>
      </div>
    </main>
  )
}
