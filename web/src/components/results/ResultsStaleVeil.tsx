// 기록에서 펼쳤을 때 결과 위에 얇게 깔리는 안내("3시간 전 결과 · 같은 질문 다시 보내기").
// 발주서 3-2 "이전 질문 결과 흐리게" / 5절 results 역할군. relativeTime은 lib/format/relativeTime로
// 상위(화면·history)가 계산해서 넘긴다 — 여기서 시각을 계산하지 않는다.

import { textRoleStyle } from '@/components/place/textRole'
import { cn } from '@/lib/utils'

export interface ResultsStaleVeilProps {
  relativeTime: string
  onResend: () => void
  className?: string
}

export function ResultsStaleVeil({ relativeTime, onResend, className }: ResultsStaleVeilProps) {
  return (
    <div
      className={cn('flex items-center justify-between gap-2 rounded-[var(--radius-field)] border px-2.5 py-1.5', className)}
      style={{ borderColor: 'var(--color-separator)', backgroundColor: 'var(--color-fill-secondary)' }}
    >
      <span style={{ ...textRoleStyle('caption'), color: 'var(--color-label-secondary)' }}>🕘 {relativeTime} 결과</span>
      <button
        type="button"
        onClick={onResend}
        className="underline-offset-2 hover:underline"
        style={{ ...textRoleStyle('caption'), color: 'var(--color-system-blue)' }}
      >
        같은 질문 다시 보내기
      </button>
    </div>
  )
}
