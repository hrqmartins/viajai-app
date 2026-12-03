'use client'

import { useEffect, useState } from 'react'
import { buttonClass } from '@/lib/ui'
import { whatsappShareUrl } from '@/lib/urls'
import { CopyButton } from './CopyButton'
import { IconChat, IconShare } from './icons'

export function ShareInvite({ url, tripName }: { url: string; tripName: string }) {
  const [canShare, setCanShare] = useState(false)

  useEffect(() => {
    setCanShare(typeof navigator !== 'undefined' && typeof navigator.share === 'function')
  }, [])

  const invitation = `Bora planejar "${tripName}" juntos no Viajaí? Entra pelo link:`

  async function shareNative() {
    try {
      await navigator.share({ title: tripName, text: invitation, url })
    } catch {
      // A pessoa fechou a janela de compartilhar; nada a fazer.
    }
  }

  return (
    <div className="mt-4 grid grid-cols-2 gap-2">
      <a
        href={whatsappShareUrl(`${invitation} ${url}`)}
        target="_blank"
        rel="noopener noreferrer"
        className={buttonClass('primary', 'col-span-2')}
      >
        <IconChat className="h-5 w-5" />
        Mandar no WhatsApp
      </a>
      <CopyButton value={url} label="Copiar link" className={canShare ? '' : 'col-span-2'} />
      {canShare ? (
        <button type="button" onClick={shareNative} className={buttonClass('ghost')}>
          <IconShare className="h-4 w-4" />
          Outros apps
        </button>
      ) : null}
    </div>
  )
}
