// 정렬 전환(추천순·거리순·평점순). 평점순은 구글 보강 결과가 있을 때만 의미가 있어
// showRating=false면 숨긴다(카카오 전용 검색은 rating이 전부 null).
// 감독 수정 발주 2번: 애플식 세그먼트 컨트롤(회색 트랙 + 흰 선택 칸)로 바꾸고, 라벨이 세로로
// 꺾이지 않게 whitespace-nowrap+shrink-0을 준다. 시각 높이는 28px 안팎이되, 버튼 자체의
// 누름 영역은 ::before로 44px까지 넓힌다(8번 — 보이는 크기는 그대로).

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
    <div
      className={cn('inline-flex shrink-0 items-center gap-0.5 rounded-chip p-0.5', className)}
      style={{ backgroundColor: 'var(--color-fill-secondary)' }}
      role="radiogroup"
      aria-label="결과 정렬"
    >
      {options.map((option) => {
        const active = option.key === value
        return (
          <button
            key={option.key}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(option.key)}
            className={cn(
              // 44px 미만(검증 지적 2026-09-25 8번) — 옆 옵션과 맞닿아 있어 HIT_AREA_BEFORE(정사각
              // 44px, 가운데 정렬)를 그대로 쓰면 옆 세그먼트 위까지 눌림 영역이 겹친다. 세로로만
              // 넓혀 위아래는 44px를 채우되 좌우는 버튼 자기 폭 그대로 둔다.
              'relative shrink-0 whitespace-nowrap rounded-chip px-2.5 py-1 text-caption1 transition-colors',
              "before:absolute before:inset-x-0 before:-top-3 before:-bottom-3 before:content-['']",
              active ? 'bg-background-tertiary text-label-primary shadow-elevation1' : 'text-label-secondary',
            )}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
