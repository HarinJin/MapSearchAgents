// 기록에서 펼쳤을 때 결과 위에 얇게 깔리는 안내("3시간 전 결과 · 같은 질문 다시 보내기").
// 발주서 3-2 "이전 질문 결과 흐리게" / 5절 results 역할군. relativeTime은 lib/format/relativeTime로
// 상위(화면·history)가 계산해서 넘긴다 — 여기서 시각을 계산하지 않는다.
// 감독 수정 발주 10번: 링크색(시스템 파랑)을 글자로 바로 쓰면 라이트에서 대비 미달이라 보정한다.

import { History } from 'lucide-react'
import { readableColor } from '@/components/place/contrastColor'
import { cn } from '@/lib/utils'

export interface ResultsStaleVeilProps {
  relativeTime: string
  onResend: () => void
  className?: string
}

export function ResultsStaleVeil({ relativeTime, onResend, className }: ResultsStaleVeilProps) {
  return (
    <div
      className={cn('flex items-center justify-between gap-2 rounded-field border px-2.5 py-1.5', className)}
      style={{ borderColor: 'var(--color-separator)', backgroundColor: 'var(--color-fill-secondary)' }}
    >
      <span className="flex items-center gap-1 whitespace-nowrap text-caption1 text-label-secondary">
        <History className="size-3" aria-hidden="true" /> {relativeTime} 결과
      </span>
      <button
        type="button"
        onClick={onResend}
        className="relative whitespace-nowrap text-caption1 underline-offset-2 before:absolute before:-inset-2 before:content-[''] hover:underline"
        style={{ color: readableColor.systemBlue }}
      >
        같은 질문 다시 보내기
      </button>
    </div>
  )
}
