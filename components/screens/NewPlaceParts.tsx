import Link from 'next/link'
import type { LinkPreview } from '@/lib/link-preview'
import { alertClass, buttonClass, cardClass, hintClass, inputBase, labelClass } from '@/lib/ui'
import { prettyUrl } from '@/lib/urls'
import { IconLink } from '../icons'
import { MapThumb } from '../MapThumb'
import { PreviewPhoto } from '../PreviewPhoto'

// Partes da tela de novo lugar: colar o link e a prévia do que o link trouxe.

export function PlaceLinkStep({ tripId, value, error }: { tripId: string; value: string; error: string | null }) {
  return (
    <section className={`${cardClass} mt-6 p-5`}>
      <form method="get" action={`/viagens/${tripId}/lugares/novo`}>
        <label htmlFor="link" className={labelClass}>
          Link do lugar
        </label>
        <input
          id="link"
          name="link"
          type="text"
          inputMode="url"
          enterKeyHint="go"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          autoFocus
          required
          defaultValue={value}
          placeholder="https://www.instagram.com/p/…"
          className={`${inputBase} mt-2 w-full`}
        />
        <p className={hintClass}>Funciona com Instagram, TikTok, Google Maps, YouTube e sites.</p>
        {error ? (
          <p role="alert" className={`${alertClass.erro} mt-4`}>
            {error}
          </p>
        ) : null}
        <button type="submit" className={buttonClass('primary', 'mt-5 w-full', 'lg')}>
          Ver lugar
        </button>
      </form>
      <Link href={`/viagens/${tripId}/lugares/novo?manual=1`} className={buttonClass('link', 'mt-2')}>
        Adicionar sem link, só com o nome
      </Link>
    </section>
  )
}

export function PlacePreviewCard({ preview }: { preview: LinkPreview }) {
  const map =
    preview.lat !== null && preview.lng !== null ? (
      <MapThumb lat={preview.lat} lng={preview.lng} width={640} height={190} fluid label="Mapa com o lugar do link" />
    ) : null
  return (
    <div className={`${cardClass} mt-6 overflow-hidden`}>
      {preview.imageUrl ? (
        <PreviewPhoto src={`/api/imagem?url=${encodeURIComponent(preview.imageUrl)}`} fallback={map} />
      ) : (
        map
      )}
      <div className="flex items-center gap-2 px-4 py-3">
        <IconLink className="h-4 w-4 shrink-0 text-turquesa-escuro" />
        <span className="min-w-0 flex-1 truncate font-mono text-[14px]" title={preview.url}>
          {prettyUrl(preview.url)}
        </span>
        <span className="shrink-0 rounded-full bg-turquesa-claro px-2.5 py-0.5 text-[12px] font-bold text-turquesa-escuro">
          {preview.siteName}
        </span>
      </div>
    </div>
  )
}
