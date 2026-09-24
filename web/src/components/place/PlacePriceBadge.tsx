// 가격대 배지. lib/format/price.ts(computePriceBadge)만 쓴다. priceLevel 없으면(카카오·미제공) 아무것도
// 그리지 않는다 — 없는 값을 지어내지 않는다(발주서 8절 1번). 감독 수정 발주 10번: 시스템 색을 글자로
// 바로 쓰면 라이트에서 대비 미달이라 readableColor로 보정한다.

import { computePriceBadge } from '@/lib/format'
import { readableColor } from './contrastColor'
import { cn } from '@/lib/utils'

export interface PlacePriceBadgeProps {
  place: { priceLevel?: string | null; lat?: number | null; lng?: number | null }
  className?: string
}

const TIER_COLOR: Record<number, string> = {
  1: readableColor.systemGreen,
  2: readableColor.systemOrange,
  3: readableColor.categoryLodging,
  4: readableColor.systemRed,
}

export function PlacePriceBadge({ place, className }: PlacePriceBadgeProps) {
  const badge = computePriceBadge(place)
  if (!badge) return null
  const color = TIER_COLOR[badge.tier] ?? 'var(--color-label-secondary)'
  return (
    <span
      className={cn('inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-chip border px-2 py-0.5 text-caption1', className)}
      style={{ color, borderColor: color }}
    >
      {badge.symbol} {badge.label}
    </span>
  )
}
