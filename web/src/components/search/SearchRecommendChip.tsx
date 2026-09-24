import * as React from 'react'

import type { Recommendation } from '@/lib/api/types'
import { Button } from '@/components/foundation/button'
import { Badge } from '@/components/foundation/badge'
import { cn } from '@/lib/utils'

// 발주서 5절 search / 3-2 "추천 카드(추천이)". "이렇게도 물어볼 수 있어요" 칩 — 이유·확인
// 가능 여부·유료 표시를 담고, 유료(cost:"paid")면 누를 때 비용 확인 후 전송한다(발주서 8절 3번).
export interface SearchRecommendChipProps {
  recommendation: Recommendation
  onSelect: (query: string) => void
  className?: string
}

const FEASIBILITY_LABEL: Record<Recommendation['feasibility'], string> = {
  searchable: '바로 검색 가능',
  partial: '부분적으로 확인 가능',
  'verify-onsite': '방문해서 확인 필요',
}

export function SearchRecommendChip({ recommendation, onSelect, className }: SearchRecommendChipProps) {
  const [confirming, setConfirming] = React.useState(false)
  const isPaid = recommendation.cost === 'paid'

  if (confirming) {
    return (
      <div
        className={cn(
          'flex shrink-0 items-center gap-s rounded-chip border border-[var(--material-thick-border)] bg-[var(--material-thick-background)] px-m py-s text-sm',
          className,
        )}
      >
        <span>리뷰 근거 확인은 유료예요. 보낼까요?</span>
        <Button size="sm" onClick={() => onSelect(recommendation.query)}>
          보내기
        </Button>
        <Button size="sm" variant="text" onClick={() => setConfirming(false)}>
          취소
        </Button>
      </div>
    )
  }

  return (
    <button
      type="button"
      onClick={() => (isPaid ? setConfirming(true) : onSelect(recommendation.query))}
      title={recommendation.why}
      className={cn(
        'flex shrink-0 flex-col items-start gap-xs rounded-card border border-[var(--material-regular-border)] bg-[var(--material-regular-background)] px-m py-s text-left shadow-elevation1 backdrop-blur-[var(--material-regular-blur)] transition-colors hover:bg-[var(--material-thick-background)]',
        className,
      )}
    >
      <div className="flex items-center gap-xs">
        <span className="text-sm">{recommendation.query}</span>
        {isPaid && (
          <span aria-label="유료" title="유료">
            💰
          </span>
        )}
      </div>
      <span className="text-caption1 text-label-secondary">{recommendation.why}</span>
      <Badge variant="glass" className="text-caption2">
        {FEASIBILITY_LABEL[recommendation.feasibility]}
      </Badge>
    </button>
  )
}
