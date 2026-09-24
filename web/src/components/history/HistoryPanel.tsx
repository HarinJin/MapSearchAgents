import type { Budget } from '@/lib/api/types'
import type { HistoryEntry } from '@/lib/history/types'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/foundation/sheet'
import { ScrollArea } from '@/components/foundation/scroll-area'
import { useIsNarrow } from '@/components/foundation/use-is-narrow'
import { cn } from '@/lib/utils'

import { ShellBudgetBadge } from '../shell/ShellBudgetBadge'
import { HistoryTurnItem } from './HistoryTurnItem'

// 발주서 5절 history / 와이어프레임 3절 "지난 질문·즐겨찾기: 넓은 화면은 왼쪽에서 밀려 나오는
// 패널, 좁은 화면은 아래에서 올라오는 시트". 즐겨찾기 모음 + 최근 20개(계획서 2-6절).
export interface HistoryPanelProps {
  /** 즐겨찾기 + 최근 20개(오래된 순 삭제는 저장소가 이미 처리한 결과). */
  entries: HistoryEntry[]
  open: boolean
  onOpenChange: (open: boolean) => void
  onExpand: (id: string) => void
  onToggleFavorite: (id: string) => void
  onResend: (message: string) => void
  /** 저장 실패 알림 자리(README 6절 "저장 실패는 ShellNotice") — 패널 안에서도 맥락을 보여준다. */
  saveError?: string | null
  /**
   * 검수 지적(2026-09-25) 6번 — 좁은 화면은 ControlSlot의 예산 배지를 숨기므로(공간이 없어서)
   * 그 대신 여기서 보여준다. 넓은 화면에서는 ControlSlot 쪽 배지가 이미 있으니 표시하지 않는다.
   */
  budget?: Budget | null
  className?: string
}

export function HistoryPanel({
  entries,
  open,
  onOpenChange,
  onExpand,
  onToggleFavorite,
  onResend,
  saveError,
  budget,
  className,
}: HistoryPanelProps) {
  const isNarrow = useIsNarrow()
  const favorites = entries.filter((e) => e.favorite)
  const recent = entries.filter((e) => !e.favorite)

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side={isNarrow ? 'bottom' : 'left'} className={cn(isNarrow ? 'h-[70vh]' : 'w-full sm:max-w-sm', className)}>
        <SheetHeader>
          <div className="flex items-center justify-between gap-s">
            <SheetTitle>지난 질문</SheetTitle>
            {isNarrow && budget ? <ShellBudgetBadge budget={budget} hideOnNarrow={false} /> : null}
          </div>
          <SheetDescription>즐겨찾기와 최근 20개를 볼 수 있어요</SheetDescription>
        </SheetHeader>

        {saveError && (
          <div className="mx-l rounded-sm bg-condition-unmet-bg px-m py-s text-footnote text-condition-unmet-text">
            {saveError}
          </div>
        )}

        <ScrollArea className="flex-1 px-l pb-l">
          {entries.length === 0 ? (
            <p className="p-m text-center text-body text-text-secondary">아직 질문 기록이 없어요</p>
          ) : (
            <div className="flex flex-col gap-l">
              {favorites.length > 0 && (
                <div className="flex flex-col gap-xs">
                  <span className="text-caption1 font-bold text-text-secondary">즐겨찾기</span>
                  {favorites.map((entry) => (
                    <HistoryTurnItem
                      key={entry.id}
                      entry={entry}
                      onExpand={onExpand}
                      onToggleFavorite={onToggleFavorite}
                      onResend={onResend}
                    />
                  ))}
                </div>
              )}
              {recent.length > 0 && (
                <div className="flex flex-col gap-xs">
                  <span className="text-caption1 font-bold text-text-secondary">최근</span>
                  {recent.map((entry) => (
                    <HistoryTurnItem
                      key={entry.id}
                      entry={entry}
                      onExpand={onExpand}
                      onToggleFavorite={onToggleFavorite}
                      onResend={onResend}
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        </ScrollArea>
      </SheetContent>
    </Sheet>
  )
}
