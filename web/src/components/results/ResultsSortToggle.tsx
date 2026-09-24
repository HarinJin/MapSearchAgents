// 정렬 전환(추천순·거리순·평점순). 평점순은 구글 보강 결과가 있을 때만 의미가 있어
// showRating=false면 숨긴다(카카오 전용 검색은 rating이 전부 null).

import { textRoleStyle } from '@/components/place/textRole'
import { cn } from '@/lib/utils'
import type { SortKey } from '@/lib/store/resultsStore'

export interface ResultsSortToggleProps {
  value: SortKey
  onChange: (sort: SortKey) => void
  showRating?: boolean
  className?: string
}

const OPTIONS: { key: SortKey; label: string }[] = [
  { key: 'recommended', label: '추천순' },
  { key: 'distance', label: '거리순' },
  { key: 'rating', label: '평점순' },
]

export function ResultsSortToggle({ value, onChange, showRating = true, className }: ResultsSortToggleProps) {
  const options = OPTIONS.filter((o) => showRating || o.key !== 'rating')
  return (
    <div className={cn('flex items-center gap-1', className)} role="radiogroup" aria-label="결과 정렬">
      {options.map((option) => {
        const active = option.key === value
        return (
          <button
            key={option.key}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(option.key)}
            className="rounded-[var(--radius-chip)] border px-2 py-0.5"
            style={{
              ...textRoleStyle('caption'),
              borderColor: active ? 'var(--color-system-blue)' : 'var(--color-separator)',
              color: active ? 'var(--color-system-blue)' : 'var(--color-label-secondary)',
              backgroundColor: active ? 'var(--color-fill-tertiary)' : 'transparent',
            }}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
