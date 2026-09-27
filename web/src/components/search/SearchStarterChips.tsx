import { useState } from 'react'
import { ChevronDown, ChevronUp, Lightbulb } from 'lucide-react'

import { STARTER_QUESTIONS } from '@/lib/tips'
import { Badge } from '@/components/foundation/badge'
import { cn } from '@/lib/utils'

// 발주서 5절 search / 3-2 "첫 화면 카드". 7가지 질문 방식(tips.ts STARTER_QUESTIONS)을 예시로
// 보여준다. 전부 위치를 포함한 문장이라(README 3-2 — 위치 없는 예시는 되묻기로 끝남),
// 눌렀을 때 바로 검색이 된다.
//
// 하린 지시(2026-09-27): 질문하기 전에 예시 카드 7장이 화면 가운데를 가득 채우면 방해된다 —
// 예시일 뿐 사용자가 정말 묻고 싶은 건 따로 있을 수 있다. 평소에는 추천 한 줄만 띄우고,
// 그 줄을 누르면 목록이 펼쳐진다.
export interface SearchStarterChipsProps {
  onSelect: (text: string) => void
  /** 처음부터 펼친 채로(스토리·시험용). */
  defaultExpanded?: boolean
  className?: string
}

const REGION_LABEL: Record<'domestic' | 'overseas', string> = {
  domestic: '국내·무료',
  overseas: '해외·유료',
}

const GLASS =
  'border border-[var(--material-regular-border)] bg-[var(--material-regular-background)] shadow-elevation1 backdrop-blur-[var(--material-regular-blur)]'

export function SearchStarterChips({ onSelect, defaultExpanded = false, className }: SearchStarterChipsProps) {
  const [expanded, setExpanded] = useState(defaultExpanded)
  const first = STARTER_QUESTIONS[0]

  if (!expanded) {
    return (
      <button
        type="button"
        onClick={() => setExpanded(true)}
        aria-expanded={false}
        className={cn(
          GLASS,
          'flex min-h-[var(--size-hit-min)] max-w-[min(var(--size-dock-w),calc(100vw-1.25rem))] items-center gap-s rounded-full px-m text-left text-footnote text-label-primary transition-transform duration-[var(--motion-duration-short)] ease-standard active:scale-[0.98]',
          className,
        )}
      >
        <Lightbulb className="size-4 shrink-0 text-[var(--color-system-yellow)]" aria-hidden />
        <span className="min-w-0 truncate">
          <span className="text-label-secondary">이렇게도 물어보세요 · </span>
          {first?.text}
        </span>
        <span className="flex shrink-0 items-center gap-0.5 text-caption1 text-text-link">
          예시 {STARTER_QUESTIONS.length}개
          <ChevronDown className="size-3.5" aria-hidden />
        </span>
      </button>
    )
  }

  return (
    <div
      className={cn(GLASS, 'flex w-[min(var(--size-dock-w),calc(100vw-1.25rem))] flex-col rounded-card p-xs', className)}
      role="region"
      aria-label="질문 예시"
    >
      <button
        type="button"
        onClick={() => setExpanded(false)}
        aria-expanded
        className="flex min-h-[var(--size-hit-min)] items-center justify-between gap-s rounded-sm px-s text-left text-footnote font-semibold text-label-secondary"
      >
        <span className="flex items-center gap-xs">
          <Lightbulb className="size-4 text-[var(--color-system-yellow)]" aria-hidden />
          이렇게도 물어볼 수 있어요 — 눌러서 바로 찾기
        </span>
        <ChevronUp className="size-4" aria-label="접기" />
      </button>
      <ul className="flex max-h-[45vh] flex-col overflow-y-auto">
        {STARTER_QUESTIONS.map((q) => (
          <li key={q.lens}>
            <button
              type="button"
              onClick={() => onSelect(q.text)}
              className="flex min-h-[var(--size-hit-min)] w-full items-center gap-s rounded-sm px-s py-xs text-left text-body text-label-primary hover:bg-fill-tertiary"
            >
              <span className="min-w-0 flex-1">{q.text}</span>
              <Badge variant={q.region === 'overseas' ? 'condition-unknown' : 'secondary'} className="shrink-0">
                {REGION_LABEL[q.region]}
              </Badge>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
