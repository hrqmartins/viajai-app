import { appIconResponse } from '@/lib/brand-icon'

export function GET() {
  return appIconResponse(512, true)
}
