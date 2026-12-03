import { appIconResponse } from '@/lib/brand-icon'

export const size = { width: 180, height: 180 }
export const contentType = 'image/png'

// O iOS arredonda os cantos sozinho: o ícone vai quadrado.
export default function AppleIcon() {
  return appIconResponse(180)
}
