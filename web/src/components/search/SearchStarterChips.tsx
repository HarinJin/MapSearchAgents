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

const CARD_CLASS =
  'flex flex-col items-start gap-xs rounded-card border border-[var(--material-regular-border)] bg-[var(--material-regular-background)] p-m text-left shadow-elevation1 backdrop-blur-[var(--material-regular-blur)] transition-transform duration-[var(--motion-duration-short)] ease-standard hover:-translate-y-0.5'

/**
 * 검증 지적(2026-09-25) 4번 — 좁은 화면에서 7개를 2열 격자로 그리면 4줄이 되어 지도를 거의
 * 덮는다. 좁은 화면은 한 줄 가로 스크롤(카드 폭 고정, 2.3장쯤 보이게)로 줄여 높이를 카드
 * 한 장으로 고정한다. 중간·넓은 화면도 세로가 너무 길지 않게 넓은 화면은 3열로.
 */
export function SearchStarterChips({ onSelect, className }: SearchStarterChipsProps) {
  return (
    // MapScreen의 deckSlotRef는 카드류(고정/최대폭)를 가운데 정렬하려고 일부러 items-center
    // (내용만큼만 넓어짐)로 둔다 — 지도 여백 계산이 그 실측 너비를 그대로 쓰기 때문에(수정
    // 발주 2단계 [치명] 항목) 여기서 그 조상을 억지로 늘리면(w-full 등) 지도 여백 계산이
    // 깨진다. 좁은 화면(가로 스크롤 줄이 화면을 거의 다 써야 함)만 뷰포트 단위(vw)로 폭을
    // 못박는다 — 부모가 몇 %인지와 무관하게 화면 자체를 기준으로 계산되므로(검증 중 실제로
    // 겪은 문제: 부모 사이즈가 안 잡혀 카드 7장 몫 그대로 1616px까지 넓어졌었다). 중간·넓은
    // 화면은 격자라 카드 자체 폭으로 이미 충분히 좁혀지니 그대로 둔다(전체 폭을 씌우면 목록창
    // 옆 남은 영역보다 넓어져 오히려 넘친다).
    <div className={cn('max-md:w-[calc(100vw-1.25rem)] max-md:max-w-full', className)}>
      <div className="flex gap-s overflow-x-auto pb-1 md:hidden" style={{ scrollbarWidth: 'none' }}>
        {STARTER_QUESTIONS.map((q) => (
          <button key={q.lens} type="button" onClick={() => onSelect(q.text)} className={cn(CARD_CLASS, 'w-[62vw] max-w-56 shrink-0')}>
            <Badge variant={q.region === 'overseas' ? 'condition-unknown' : 'secondary'}>{REGION_LABEL[q.region]}</Badge>
            <span className="line-clamp-3 text-body">{q.text}</span>
          </button>
        ))}
      </div>
      <div className="hidden grid-cols-2 gap-s md:grid lg:grid-cols-3">
        {STARTER_QUESTIONS.map((q) => (
          <button key={q.lens} type="button" onClick={() => onSelect(q.text)} className={CARD_CLASS}>
            <Badge variant={q.region === 'overseas' ? 'condition-unknown' : 'secondary'}>{REGION_LABEL[q.region]}</Badge>
            <span className="text-body">{q.text}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
