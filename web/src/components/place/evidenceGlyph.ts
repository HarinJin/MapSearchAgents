// 조건-증거 상태 글리프·출처 라벨. docs/ux-evidence-modules.md §4.5 (met=✓ / likely=~ / unknown=? / unmet=✗,
// 출처: api=지도·API, review=리뷰, inference=추정). PlaceEvidenceBadge·PlaceSwipeCard가 같이 쓴다.

import type { EvidenceSource, EvidenceStatus } from '@/lib/api/types'

export const EVIDENCE_STATUS_GLYPH: Record<EvidenceStatus, string> = {
  met: '✓',
  likely: '~',
  unknown: '?',
  unmet: '✗',
}

export const EVIDENCE_SOURCE_LABEL: Record<EvidenceSource, string> = {
  api: '지도',
  review: '리뷰',
  inference: '추정',
}

/** 상태 글리프 색은 조건 배지 색(met/partial/unknown/unmet) 팔레트를 재사용한다. likely는 partial에 대응. */
export function evidenceStatusColorVar(status: EvidenceStatus): string {
  if (status === 'met') return 'var(--color-condition-met-text)'
  if (status === 'likely') return 'var(--color-condition-partial-text)'
  if (status === 'unmet') return 'var(--color-condition-unmet-text)'
  return 'var(--color-condition-unknown-text)'
}

export function evidenceSourceColorVar(source: EvidenceSource): string {
  if (source === 'review') return 'var(--color-system-blue)'
  if (source === 'inference') return 'var(--color-label-tertiary)'
  return 'var(--color-label-secondary)'
}
