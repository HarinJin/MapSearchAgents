// 영업 여부. openNow: null은 "확인 안 됨"이지 "닫음"이 아니다(발주서 8절 8번, README 3-3).
// lib/format/openStatus.ts만 쓰고 새 판정을 만들지 않는다.

import { getOpenStatus, formatOpenStatusLabel } from '@/lib/format'
import { textRoleStyle } from './textRole'
import { cn } from '@/lib/utils'

export interface PlaceOpenStatusProps {
  openNow: boolean | null | undefined
  closingWarning?: string | null
  className?: string
}

const COLOR_BY_STATUS: Record<'open' | 'closed' | 'unknown', string> = {
  open: 'var(--color-system-green)',
  closed: 'var(--color-system-red)',
  unknown: 'var(--color-label-tertiary)',
}

export function PlaceOpenStatus({ openNow, closingWarning, className }: PlaceOpenStatusProps) {
  const status = getOpenStatus(openNow)
  return (
    <span
      className={cn('inline-flex items-center gap-1', className)}
      style={{ ...textRoleStyle('annotation'), color: COLOR_BY_STATUS[status] }}
    >
      <span>{formatOpenStatusLabel(openNow)}</span>
      {closingWarning ? (
        <span style={{ color: 'var(--color-system-orange)' }}>· ⚠️ {closingWarning}</span>
      ) : null}
    </span>
  )
}
