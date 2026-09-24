// 기다리는 동안 보여줄 질문 방식 팁. 발주서 5절 agent: "AgentTipCard(recommend-playbook.md
// 1절 문구)", 6절 4번 "기다리는 동안 보여줄 콘텐츠: 질문 방식 팁 카드". 문구는
// web/src/lib/tips.ts WAITING_TIPS(발주서 문구 원본에서 그대로 옮긴 정적 문구)를 쓴다.
import { useEffect, useState } from 'react'
import { Lightbulb } from 'lucide-react'

import { WAITING_TIPS } from '@/lib/tips'
import { cn } from '@/lib/utils'

import { usePrefersReducedMotion } from './usePrefersReducedMotion'

import type { WaitingTip } from '@/lib/tips'

export interface AgentTipCardProps {
  /** 기본은 lib/tips.ts WAITING_TIPS(7가지 렌즈). 스토리·시험용으로만 덮어쓴다. */
  tips?: WaitingTip[]
  /** 몇 ms마다 다음 팁으로 바꿀지. */
  intervalMs?: number
  /** 지정하면 자동 순환을 멈추고 그 인덱스만 보여준다(시험용). */
  activeIndex?: number
  className?: string
}

export function AgentTipCard({ tips = WAITING_TIPS, intervalMs = 6000, activeIndex, className }: AgentTipCardProps) {
  const [index, setIndex] = useState(0)
  const reducedMotion = usePrefersReducedMotion()

  useEffect(() => {
    if (activeIndex != null || tips.length <= 1) return
    const id = window.setInterval(() => setIndex((i) => (i + 1) % tips.length), intervalMs)
    return () => window.clearInterval(id)
  }, [activeIndex, tips.length, intervalMs])

  const tip = tips[activeIndex ?? index % tips.length]
  if (!tip) return null

  return (
    <div
      className={cn(
        // ShellOverlayFrame(부품공 A)이 조상에 pointer-events:none을 두는 경우가 있어 뿌리에서 켜 둔다(검수 지시 1번).
        'pointer-events-auto max-w-[17.5rem] rounded-[var(--radius-card)] border border-[var(--material-thin-border)] bg-[var(--material-thin-background)] p-3 text-[var(--type-footnote-size)] leading-relaxed text-[var(--color-label-primary)] shadow-[var(--shadow-elevation1)] backdrop-blur-[var(--material-thin-blur)]',
        !reducedMotion && 'transition-opacity duration-300',
        className,
      )}
      role="status"
      aria-live="polite"
    >
      <span className="mb-1 flex items-center gap-1 text-[var(--type-caption2-size)] font-semibold text-[var(--color-system-blue)]">
        <Lightbulb className="h-3 w-3 shrink-0" />
        {tip.lensName} 방식으로도 물어보세요
      </span>
      <span>{tip.text}</span>
    </div>
  )
}
