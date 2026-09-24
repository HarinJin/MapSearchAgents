import type { Answer } from '@/lib/api/types'
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from '@/components/foundation/drawer'
import { ScrollArea } from '@/components/foundation/scroll-area'
import { SearchChipRow } from '@/components/search/SearchChipRow'

import { AnswerConditionBadge } from './AnswerConditionBadge'

// 발주서 5절 answer / 와이어프레임 3절 "답변 카드 전체: 말풍선을 누르면 조건 배지·한계 안내·
// 결과 조정 칩까지 펼쳐진다". AgentBubble(부품공 C)을 누르면 open=true가 되는 시트 — 트리거는
// 이 부품 밖(AgentBubble)에 있으므로 항상 open/onOpenChange로 제어한다.
export interface AnswerSheetProps {
  answer: Answer
  /** 요약 문장이 아니라 이 값으로 "N곳" 개수를 센다(발주서 6절 결과 통합 규칙 7). */
  placesCount: number
  open: boolean
  onOpenChange: (open: boolean) => void
  /** 결과 조정 칩(answer.suggestions)을 누르면 그 문장이 그대로 전송된다. */
  onSelectSuggestion: (query: string) => void
  className?: string
}

export function AnswerSheet({ answer, placesCount, open, onOpenChange, onSelectSuggestion, className }: AnswerSheetProps) {
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className={className}>
        <DrawerHeader>
          <DrawerTitle>답변</DrawerTitle>
          <DrawerDescription>장소 {placesCount}곳을 살펴봤어요</DrawerDescription>
        </DrawerHeader>

        <ScrollArea className="max-h-[60vh] px-l pb-l">
          <div className="flex flex-col gap-l">
            <p className="text-body">{answer.summary}</p>

            {answer.conditions.length > 0 && (
              <div className="flex flex-col gap-s">
                <span className="text-caption1 font-bold text-label-secondary">조건</span>
                {answer.conditions.map((c, i) => (
                  <AnswerConditionBadge key={c.id ?? i} status={c.status} label={c.label} note={c.note} />
                ))}
              </div>
            )}

            {answer.limitations.length > 0 && (
              <div className="flex flex-col gap-xs">
                <span className="text-caption1 font-bold text-label-secondary">확인하지 못한 것</span>
                <ul className="flex flex-col gap-xs">
                  {answer.limitations.map((l, i) => (
                    <li key={i} className="flex gap-xs text-footnote text-label-secondary">
                      <span aria-hidden>·</span>
                      <span>{l}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {answer.suggestions.length > 0 && (
              <div className="flex flex-col gap-s">
                <span className="text-caption1 font-bold text-label-secondary">이렇게도 볼 수 있어요</span>
                <SearchChipRow
                  items={answer.suggestions.map((s, i) => ({
                    id: String(i),
                    label: s,
                    onSelect: () => onSelectSuggestion(s),
                  }))}
                />
              </div>
            )}
          </div>
        </ScrollArea>
      </DrawerContent>
    </Drawer>
  )
}
