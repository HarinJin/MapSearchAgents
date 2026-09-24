import { X } from 'lucide-react'

import type { Answer } from '@/lib/api/types'
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from '@/components/foundation/drawer'
import { HIT_AREA_BEFORE } from '@/components/foundation/hit-area'
import { ScrollArea } from '@/components/foundation/scroll-area'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/foundation/sheet'
import { useIsNarrow } from '@/components/foundation/use-is-narrow'
import { SearchChipRow } from '@/components/search/SearchChipRow'
import { cn } from '@/lib/utils'

import { AnswerConditionBadge } from './AnswerConditionBadge'

// 발주서 5절 answer / 와이어프레임 3절 "답변 카드 전체: 말풍선을 누르면 조건 배지·한계 안내·
// 결과 조정 칩까지 펼쳐진다". AgentBubble(부품공 C)을 누르면 open=true가 되는 시트 — 트리거는
// 이 부품 밖(AgentBubble)에 있으므로 항상 open/onOpenChange로 제어한다.
//
// 검수 지적(2026-09-25) 7번 — 넓은 화면은 가운데 줄 폭(560, --size-dock-w)의 오른쪽 패널로,
// 좁은 화면은 예전처럼 아래 시트로. Drawer(vaul)는 기본 닫기 버튼이 없어서 직접 보이는 X를 단다
// (Sheet는 foundation이 이미 보이는 X를 그린다).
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

function AnswerBody({ answer, placesCount, onSelectSuggestion }: Pick<AnswerSheetProps, 'answer' | 'placesCount' | 'onSelectSuggestion'>) {
  return (
    <ScrollArea className="max-h-[60vh] min-h-0 flex-1 px-l pb-l">
      <div className="flex flex-col gap-l">
        <p className="text-body">{answer.summary}</p>
        <p className="text-footnote text-text-secondary">장소 {placesCount}곳을 살펴봤어요</p>

        {answer.conditions.length > 0 && (
          <div className="flex flex-col gap-s">
            <span className="text-caption1 font-bold text-text-secondary">조건</span>
            {answer.conditions.map((c, i) => (
              <AnswerConditionBadge key={c.id ?? i} status={c.status} label={c.label} note={c.note} />
            ))}
          </div>
        )}

        {answer.limitations.length > 0 && (
          <div className="flex flex-col gap-xs">
            <span className="text-caption1 font-bold text-text-secondary">확인하지 못한 것</span>
            <ul className="flex flex-col gap-xs">
              {answer.limitations.map((l, i) => (
                <li key={i} className="flex gap-xs text-footnote text-text-secondary">
                  <span aria-hidden>·</span>
                  <span>{l}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {answer.suggestions.length > 0 && (
          <div className="flex flex-col gap-s">
            <span className="text-caption1 font-bold text-text-secondary">이렇게도 볼 수 있어요</span>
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
  )
}

export function AnswerSheet({ answer, placesCount, open, onOpenChange, onSelectSuggestion, className }: AnswerSheetProps) {
  const isNarrow = useIsNarrow()

  if (isNarrow) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange}>
        <DrawerContent className={className}>
          <DrawerHeader>
            <div className="flex items-center justify-between gap-s">
              <DrawerTitle>답변</DrawerTitle>
              {/* Drawer(vaul)는 기본 닫기 버튼이 없어서 직접 단다. */}
              <button
                type="button"
                aria-label="닫기"
                onClick={() => onOpenChange(false)}
                className={cn('relative flex items-center justify-center rounded-sm text-label-tertiary opacity-70 hover:opacity-100', HIT_AREA_BEFORE)}
              >
                <X className="size-4" />
              </button>
            </div>
            <DrawerDescription>장소 {placesCount}곳을 살펴봤어요</DrawerDescription>
          </DrawerHeader>
          <AnswerBody answer={answer} placesCount={placesCount} onSelectSuggestion={onSelectSuggestion} />
        </DrawerContent>
      </Drawer>
    )
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className={cn('w-full sm:max-w-[var(--size-dock-w)]', className)}>
        <SheetHeader>
          <SheetTitle>답변</SheetTitle>
          <SheetDescription>장소 {placesCount}곳을 살펴봤어요</SheetDescription>
        </SheetHeader>
        <AnswerBody answer={answer} placesCount={placesCount} onSelectSuggestion={onSelectSuggestion} />
      </SheetContent>
    </Sheet>
  )
}
