import type { Budget } from '@/lib/api/types'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/foundation/tooltip'

import { ShellGlassPanel } from './ShellGlassPanel'

// 발주서 5절 shell / 3-1 "구글 예산 배지". ControlSlot(오른쪽 위)에 놓인다. 좁은 화면(≤767)에서는
// 숨긴다(와이어프레임 4절 — 🕘 패널 안으로 옮겨간다). budget이 아직 안 왔으면 아무것도 그리지 않는다
// (가짜 진행률·추측 숫자를 보여주지 않는다).
export interface ShellBudgetBadgeProps {
  budget: Budget | null
}

export function ShellBudgetBadge({ budget }: ShellBudgetBadgeProps) {
  if (!budget) return null

  const searchNearCap = budget.textSearchCalls >= budget.textSearchCap
  const reviewNearCap = budget.detailsCalls >= budget.detailsCap

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <ShellGlassPanel
            radiusClassName="rounded-chip"
            className="hidden items-center px-m py-xs text-caption1 text-label-secondary md:inline-flex"
            data-search-near-cap={searchNearCap}
          >
            구글 오늘 {budget.textSearchCalls}/{budget.textSearchCap}
          </ShellGlassPanel>
        </TooltipTrigger>
        <TooltipContent side="left">
          <div className="flex flex-col gap-xs text-left">
            <span>검색 {budget.textSearchCalls}/{budget.textSearchCap}</span>
            <span>
              리뷰 {budget.detailsCalls}/{budget.detailsCap}
              {reviewNearCap ? ' · 오늘 한도 도달' : ''}
            </span>
            {budget.photoCalls != null && budget.photoCap != null && (
              <span>사진 {budget.photoCalls}/{budget.photoCap}</span>
            )}
            <span className="text-label-tertiary">{budget.date}</span>
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}
