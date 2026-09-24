// 목록 줄. 번호·이름·유형·거리 + 상태(♥ 찜 / ✕ 넘김 / ✓ 결정), 맨 위 카드와 같은 줄 강조
// (와이어프레임 3절·v3 0절). 누르면 그 장소가 카드 뭉치 맨 위로 온다.

import { textRoleStyle } from '@/components/place/textRole'
import { cn } from '@/lib/utils'

export type ResultsListRowStatus = 'liked' | 'passed' | 'chosen' | null

export interface ResultsListRowProps {
  index: number
  displayName: string
  categoryName?: string | null
  distanceText?: string | null
  status: ResultsListRowStatus
  isTop: boolean
  onSelect: () => void
  className?: string
}

const STATUS_GLYPH: Record<Exclude<ResultsListRowStatus, null>, string> = {
  liked: '♥',
  passed: '✕',
  chosen: '✓',
}

const STATUS_COLOR: Record<Exclude<ResultsListRowStatus, null>, string> = {
  liked: 'var(--color-system-red)',
  passed: 'var(--color-label-tertiary)',
  chosen: 'var(--color-system-blue)',
}

export function ResultsListRow({ index, displayName, categoryName, distanceText, status, isTop, onSelect, className }: ResultsListRowProps) {
  return (
    <li
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onSelect()
        }
      }}
      className={cn('flex cursor-pointer items-center gap-2 rounded-[var(--radius-field)] px-2 py-1.5', className)}
      style={{ backgroundColor: isTop ? 'var(--color-fill-tertiary)' : undefined }}
    >
      <span
        className="flex size-6 shrink-0 items-center justify-center rounded-full border-2 font-bold"
        style={{
          ...textRoleStyle('caption'),
          borderColor: 'var(--color-label-primary)',
          backgroundColor: isTop ? 'var(--color-label-primary)' : 'transparent',
          color: isTop ? 'var(--color-background-tertiary)' : 'var(--color-label-primary)',
        }}
      >
        {index}
      </span>
      <span className="min-w-0 flex-1">
        <b className="block truncate" style={{ ...textRoleStyle('annotation'), color: 'var(--color-label-primary)' }}>
          {displayName}
        </b>
        <span className="block truncate" style={{ ...textRoleStyle('caption'), color: 'var(--color-label-secondary)' }}>
          {[categoryName, distanceText].filter(Boolean).join(' · ')}
        </span>
      </span>
      {status ? (
        <span className="w-5 shrink-0 text-center" style={{ color: STATUS_COLOR[status] }} aria-hidden="true">
          {STATUS_GLYPH[status]}
        </span>
      ) : null}
    </li>
  )
}
