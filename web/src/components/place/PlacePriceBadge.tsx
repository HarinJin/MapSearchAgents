// 가격대 배지. lib/format/price.ts(computePriceBadge)만 쓴다. priceLevel 없으면(카카오·미제공) 아무것도
// 그리지 않는다 — 없는 값을 지어내지 않는다(발주서 8절 1번).

import { computePriceBadge } from '@/lib/format'
import { textRoleStyle } from './textRole'
import { cn } from '@/lib/utils'

export interface PlacePriceBadgeProps {
  place: { priceLevel?: string | null; lat?: number | null; lng?: number | null }
  className?: string
}

const TIER_COLOR: Record<number, string> = {
  1: 'var(--color-system-green)',
  2: 'var(--color-system-orange)',
  3: 'var(--color-category-lodging)',
  4: 'var(--color-system-red)',
}

export function PlacePriceBadge({ place, className }: PlacePriceBadgeProps) {
  const badge = computePriceBadge(place)
  if (!badge) return null
  const color = TIER_COLOR[badge.tier] ?? 'var(--color-label-secondary)'
  return (
    <span
      className={cn('inline-flex items-center gap-1 rounded-[var(--radius-chip)] border px-2 py-0.5', className)}
      style={{ ...textRoleStyle('caption'), color, borderColor: color }}
    >
      {badge.symbol} {badge.label}
    </span>
  )
}
