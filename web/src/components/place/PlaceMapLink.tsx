// 지도 링크. 모든 장소에 필수(발주서 8절 4번). provider로 카카오맵/구글맵 라벨만 바꾼다 — 링크는
// placeUrl 그대로, 새 URL을 만들지 않는다.

import { ExternalLink } from 'lucide-react'
import { textRoleStyle } from './textRole'
import { cn } from '@/lib/utils'
import type { Provider } from '@/lib/api/types'

export interface PlaceMapLinkProps {
  placeUrl: string
  provider?: Provider
  className?: string
}

export function PlaceMapLink({ placeUrl, provider, className }: PlaceMapLinkProps) {
  const label = provider === 'google' ? 'Google Maps에서 열기' : '카카오맵에서 열기'
  return (
    <a
      href={placeUrl}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        'inline-flex items-center gap-1 rounded-[var(--radius-chip)] border px-2 py-0.5 underline-offset-2 hover:underline',
        className,
      )}
      style={{ ...textRoleStyle('caption'), color: 'var(--color-system-blue)', borderColor: 'var(--color-separator)' }}
    >
      {label} <ExternalLink className="size-3" aria-hidden="true" />
    </a>
  )
}
