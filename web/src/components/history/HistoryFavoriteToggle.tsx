import { Star } from 'lucide-react'

import { cn } from '@/lib/utils'

// 발주서 5절 history. HistoryTurnItem의 "별" 표시 + 누르면 즐겨찾기 전환.
// 즐겨찾기는 최근 20개 삭제 대상에서 빠진다(발주서 6절 "질문 기록").
export interface HistoryFavoriteToggleProps {
  favorite: boolean
  onToggle: () => void
  className?: string
}

export function HistoryFavoriteToggle({ favorite, onToggle, className }: HistoryFavoriteToggleProps) {
  return (
    <button
      type="button"
      aria-pressed={favorite}
      aria-label={favorite ? '즐겨찾기 해제' : '즐겨찾기에 추가'}
      onClick={(e) => {
        e.stopPropagation()
        onToggle()
      }}
      className={cn('flex size-11 shrink-0 items-center justify-center rounded-sm text-label-tertiary hover:bg-fill-tertiary', className)}
    >
      <Star className={cn('size-5', favorite && 'fill-system-yellow text-system-yellow')} />
    </button>
  )
}
