import { STARTER_QUESTIONS } from '@/lib/tips'
import { Badge } from '@/components/foundation/badge'
import { cn } from '@/lib/utils'

// 발주서 5절 search / 3-2 "첫 화면 카드". 7가지 질문 방식(tips.ts STARTER_QUESTIONS)을 예시로
// 하나씩 보여준다. 전부 위치를 포함한 문장이라(README 3-2 — 위치 없는 예시는 되묻기로 끝남),
// 눌렀을 때 바로 검색이 된다.
export interface SearchStarterChipsProps {
  onSelect: (text: string) => void
  className?: string
}

const REGION_LABEL: Record<'domestic' | 'overseas', string> = {
  domestic: '국내·무료',
  overseas: '해외·유료',
}

export function SearchStarterChips({ onSelect, className }: SearchStarterChipsProps) {
  return (
    <div className={cn('grid grid-cols-1 gap-s sm:grid-cols-2', className)}>
      {STARTER_QUESTIONS.map((q) => (
        <button
          key={q.lens}
          type="button"
          onClick={() => onSelect(q.text)}
          className="flex flex-col items-start gap-xs rounded-card border border-[var(--material-regular-border)] bg-[var(--material-regular-background)] p-m text-left shadow-elevation1 backdrop-blur-[var(--material-regular-blur)] transition-transform duration-[var(--motion-duration-short)] ease-standard hover:-translate-y-0.5"
        >
          <Badge variant={q.region === 'overseas' ? 'condition-unknown' : 'secondary'}>{REGION_LABEL[q.region]}</Badge>
          <span className="text-body">{q.text}</span>
        </button>
      ))}
    </div>
  )
}
