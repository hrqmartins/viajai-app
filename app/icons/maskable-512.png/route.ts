import { appIconResponse } from '@/lib/brand-icon'

// O Android recorta o ícone em círculo ou gota; o pino já cabe na área segura.
export function GET() {
  return appIconResponse(512)
}
