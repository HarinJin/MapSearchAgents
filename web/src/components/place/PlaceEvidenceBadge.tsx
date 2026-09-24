// 조건별 근거 배지. docs/ux-evidence-modules.md §4.5. status 글리프(✓/~/?/✗) + 조건 라벨 +
// evidence 문구(60자 클립은 백엔드가 이미 함) + 출처 태그(지도/API/리뷰/추정).

import { textRoleStyle } from './textRole'
import { EVIDENCE_STATUS_GLYPH, EVIDENCE_SOURCE_LABEL, evidenceStatusColorVar, evidenceSourceColorVar } from './evidenceGlyph'
import { cn } from '@/lib/utils'
import type { EvidenceItem } from '@/lib/api/types'

export interface PlaceEvidenceBadgeProps {
  item: EvidenceItem
  /** understood.conditions[]/answer.conditions[]에서 conditionId로 찾은 사람이 읽는 라벨. 없으면 conditionId를 보여준다. */
  label?: string
  className?: string
}

export function PlaceEvidenceBadge({ item, label, className }: PlaceEvidenceBadgeProps) {
  const statusColor = evidenceStatusColorVar(item.status)
  const sourceColor = evidenceSourceColorVar(item.source)
  return (
    <span
      className={cn('inline-flex max-w-full items-center gap-1 rounded-[var(--radius-chip)] border px-2 py-0.5', className)}
      style={{ ...textRoleStyle('caption'), borderColor: 'var(--color-separator)' }}
      title={item.evidence}
    >
      <span style={{ color: statusColor }} aria-hidden="true">
        {EVIDENCE_STATUS_GLYPH[item.status]}
      </span>
      <span className="truncate" style={{ color: 'var(--color-label-primary)' }}>
        {label ?? item.conditionId}
      </span>
      <span style={{ color: sourceColor }}>({EVIDENCE_SOURCE_LABEL[item.source]})</span>
    </span>
  )
}
