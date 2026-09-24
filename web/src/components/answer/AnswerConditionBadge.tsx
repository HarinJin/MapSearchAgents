import type { ConditionStatus } from '@/lib/api/types'
import { Badge } from '@/components/foundation/badge'

// 발주서 5절 answer / 3-2 "답변 카드"의 조건 배지(충족/부분/확인 필요/불충족).
// tokens.ts color.condition 4상태를 그대로 쓴다(foundation Badge의 condition-* variant).
export interface AnswerConditionBadgeProps {
  status: ConditionStatus
  label: string
  note?: string
  className?: string
}

const STATUS_VARIANT: Record<ConditionStatus, 'condition-met' | 'condition-partial' | 'condition-unknown' | 'condition-unmet'> = {
  met: 'condition-met',
  partial: 'condition-partial',
  unknown: 'condition-unknown',
  unmet: 'condition-unmet',
}

const STATUS_ICON: Record<ConditionStatus, string> = {
  met: '✓',
  partial: '△',
  unknown: '?',
  unmet: '✕',
}

export function AnswerConditionBadge({ status, label, note, className }: AnswerConditionBadgeProps) {
  return (
    <div className={className}>
      <Badge variant={STATUS_VARIANT[status]}>
        <span aria-hidden>{STATUS_ICON[status]}</span> {label}
      </Badge>
      {note && <p className="mt-xs text-caption1 text-label-secondary">{note}</p>}
    </div>
  )
}
