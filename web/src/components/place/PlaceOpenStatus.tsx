// 영업 여부. openNow: null은 "확인 안 됨"이지 "닫음"이 아니다(발주서 8절 8번, README 3-3).
// lib/format/openStatus.ts만 쓰고 새 판정을 만들지 않는다. 감독 수정 발주 10번: 초록/빨강을
// 글자색으로 바로 쓰면 라이트에서 대비 미달이라 readableColor로 진하게 보정한다.

import { CircleAlert, TriangleAlert } from 'lucide-react'
import { getOpenStatus, formatOpenStatusLabel } from '@/lib/format'
import { readableColor } from './contrastColor'
import { cn } from '@/lib/utils'

export interface PlaceOpenStatusProps {
  openNow: boolean | null | undefined
  closingWarning?: string | null
  className?: string
}

const COLOR_BY_STATUS: Record<'open' | 'closed' | 'unknown', string> = {
  open: readableColor.systemGreen,
  closed: readableColor.systemRed,
  unknown: 'var(--color-label-tertiary)',
}

export function PlaceOpenStatus({ openNow, closingWarning, className }: PlaceOpenStatusProps) {
  const status = getOpenStatus(openNow)
  const label = formatOpenStatusLabel(openNow).replace(/^[🟢🔴]\s*/u, '')
  return (
    <span className={cn('inline-flex items-center gap-1 text-footnote', className)}>
      <span className="inline-flex items-center gap-1" style={{ color: COLOR_BY_STATUS[status] }}>
        {status === 'unknown' ? <CircleAlert className="size-3" aria-hidden="true" /> : <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: status === 'open' ? 'var(--color-system-green)' : 'var(--color-system-red)' }} />}
        {label}
      </span>
      {closingWarning ? (
        <span className="inline-flex items-center gap-0.5" style={{ color: readableColor.systemOrange }}>
          · <TriangleAlert className="size-3" aria-hidden="true" /> {closingWarning}
        </span>
      ) : null}
    </span>
  )
}
