// 지도 링크. 모든 장소에 필수(발주서 8절 4번). provider로 카카오맵/구글맵 라벨만 바꾼다 — 링크는
// placeUrl 그대로, 새 URL을 만들지 않는다. 감독 수정 발주 2·8·10번: 줄바꿈 금지, 보이는 크기(22~27px)는
// 그대로 두되 누름 영역만 44px로 넓히고(::before 확장), 링크색은 readableColor로 대비 보정한다.

import { ExternalLink } from 'lucide-react'
import { readableColor } from './contrastColor'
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
        'relative inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-chip border px-2 py-0.5 text-caption1 underline-offset-2 before:absolute before:-inset-2 before:content-[""] hover:underline',
        className,
      )}
      style={{ color: readableColor.systemBlue, borderColor: 'var(--color-separator)' }}
    >
      {label} <ExternalLink className="size-3 shrink-0" aria-hidden="true" />
    </a>
  )
}
