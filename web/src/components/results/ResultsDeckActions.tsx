// 카드 뭉치 아래 조작줄: ✕ 다음 · 남은 N · ♥ 찜 · 찜 N(누르면 찜 목록). 끌기의 버튼 대체판
// (와이어프레임 W16 터치 대체). 1차 행동(보내기)과 구분해 강조색을 쓰지 않는다(W17).

import { Heart, X } from 'lucide-react'
import { textRoleStyle } from '@/components/place/textRole'
import { cn } from '@/lib/utils'

export interface ResultsDeckActionsProps {
  remaining: number
  likedCount: number
  onPass: () => void
  onLike: () => void
  onOpenLikes?: () => void
  disabled?: boolean
  className?: string
}

export function ResultsDeckActions({ remaining, likedCount, onPass, onLike, onOpenLikes, disabled, className }: ResultsDeckActionsProps) {
  return (
    <div className={cn('flex items-center gap-3', className)}>
      <button
        type="button"
        onClick={onPass}
        disabled={disabled}
        aria-label="다음 장소"
        className="flex size-[var(--size-hit-min)] items-center justify-center rounded-full border text-xl disabled:opacity-40"
        style={{ borderColor: 'var(--color-separator)', backgroundColor: 'var(--color-background-tertiary)', color: 'var(--color-label-primary)' }}
      >
        <X className="size-5" aria-hidden="true" />
      </button>

      <span style={{ ...textRoleStyle('annotation'), color: 'var(--color-label-secondary)', minWidth: '3.5rem', textAlign: 'center' }}>
        {remaining > 0 ? `남은 ${remaining}` : '끝'}
      </span>

      <button
        type="button"
        onClick={onLike}
        disabled={disabled}
        aria-label="찜하기"
        className="flex size-[var(--size-hit-min)] items-center justify-center rounded-full text-xl disabled:opacity-40"
        style={{ backgroundColor: 'var(--color-label-primary)', color: 'var(--color-background-tertiary)' }}
      >
        <Heart className="size-5" aria-hidden="true" fill="currentColor" />
      </button>

      {onOpenLikes ? (
        <button
          type="button"
          onClick={onOpenLikes}
          className="ml-1 underline-offset-2 hover:underline"
          style={{ ...textRoleStyle('caption'), color: 'var(--color-label-secondary)' }}
        >
          찜 {likedCount}
        </button>
      ) : null}
    </div>
  )
}
