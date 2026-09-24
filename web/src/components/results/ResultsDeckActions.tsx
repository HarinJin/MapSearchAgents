// 카드 뭉치 아래 조작줄: ✕ 다음 · 남은 N · ♥ 찜 · 찜 N(누르면 찜 목록). 끌기의 버튼 대체판
// (와이어프레임 W16 터치 대체). 1차 행동(보내기)과 구분해 강조색을 쓰지 않는다(W17).
// 감독 수정 발주 5번: 글자가 지도 위에 배경 없이 뜨지 않도록, 전체를 유리 알약 하나로 묶는다.
// p-1.5(6px) + 버튼 44px(--size-hit-min)이 더해져 알약 높이가 자연스럽게 56px가 된다.

import { Heart, X } from 'lucide-react'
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
    <div
      className={cn('pointer-events-auto inline-flex items-center gap-m rounded-chip border p-1.5', className)}
      style={{
        backgroundColor: 'var(--material-regular-background)',
        borderColor: 'var(--material-regular-border)',
        backdropFilter: 'blur(var(--material-regular-blur))',
        boxShadow: 'var(--shadow-elevation2)',
      }}
    >
      <button
        type="button"
        onClick={onPass}
        disabled={disabled}
        aria-label="다음 장소"
        className="flex size-[var(--size-hit-min)] items-center justify-center rounded-full border text-label-primary disabled:opacity-40"
        style={{ borderColor: 'var(--color-separator)', backgroundColor: 'var(--color-background-tertiary)' }}
      >
        <X className="size-5" aria-hidden="true" />
      </button>

      {/* 검증 지적(2026-09-25) 10번 — 유리 알약이 지도 위에 뜨는데(배경이 지도 픽셀마다
          달라짐) label-secondary(회색)는 밝은 지도 구간에서 대비가 흔들릴 수 있다. 상태를
          알려주는 핵심 글자라 label-primary로 올려 여유를 둔다. */}
      <span className="min-w-14 text-center text-footnote text-label-primary">{remaining > 0 ? `남은 ${remaining}` : '끝'}</span>

      <button
        type="button"
        onClick={onLike}
        disabled={disabled}
        aria-label="찜하기"
        className="flex size-[var(--size-hit-min)] items-center justify-center rounded-full bg-label-primary text-background-tertiary disabled:opacity-40"
      >
        <Heart className="size-5" aria-hidden="true" fill="currentColor" />
      </button>

      {onOpenLikes ? (
        <button
          type="button"
          onClick={onOpenLikes}
          className="relative flex h-[var(--size-hit-min)] items-center whitespace-nowrap px-1 text-footnote text-label-secondary underline-offset-2 before:absolute before:-inset-1 before:content-[''] hover:underline"
        >
          찜 {likedCount}
        </button>
      ) : null}
    </div>
  )
}
