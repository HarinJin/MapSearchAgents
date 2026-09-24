import { Coins } from 'lucide-react'

import { cn } from '@/lib/utils'
import { Badge } from '@/components/foundation/badge'
import { HIT_AREA_BEFORE } from '@/components/foundation/hit-area'

// 발주서 5절 search / 와이어프레임 3절 ChipRow. 에코 칩(들은 것) → 이해 후에는 추천·결과 조정 칩
// (누르면 그 문장이 그대로 전송) 순으로 한 줄 가로 스크롤한다. 왼쪽 여백을 캐릭터 폭만큼 비워
// AgentStage(명령창 윗변 왼쪽에 18px 걸침)와 겹치지 않게 한다.
export interface SearchChipRowItem {
  id: string
  label: string
  /** 있으면 눌러서 보낼 수 있는 칩(추천·결과 조정). 없으면 에코처럼 보기만 하는 칩. */
  onSelect?: () => void
  /** 유료 칩(추천 cost:"paid")임을 보여주는 표시. */
  paid?: boolean
}

export interface SearchChipRowProps {
  items: SearchChipRowItem[]
  /** 캐릭터가 걸치는 자리만큼 왼쪽 여백을 둘지(SearchDock 안에서 쓸 때 true). */
  leadingGap?: boolean
  /** items가 비었을 때 대신 보여줄 안내(예: "질문 방식 팁 1줄"). */
  emptyHint?: string
  className?: string
}

export function SearchChipRow({ items, leadingGap = false, emptyHint, className }: SearchChipRowProps) {
  if (!items.length) {
    if (!emptyHint) return null
    return (
      <div className={cn('overflow-x-auto text-caption1 text-text-secondary', leadingGap && 'pl-[var(--size-char-sm)]', className)}>
        {emptyHint}
      </div>
    )
  }

  return (
    <div
      className={cn('flex gap-xs overflow-x-auto', leadingGap && 'pl-[var(--size-char-sm)]', className)}
      style={{ scrollbarWidth: 'none' }}
    >
      {items.map((item) =>
        item.onSelect ? (
          // 검수 지적(2026-09-25) 9번 — 칩 보이는 크기(25px 안팎)는 그대로 두고, 투명 눌림
          // 영역만 hit-min(44px)으로 넓힌다(HIT_AREA_BEFORE, foundation 공용 유틸).
          <button key={item.id} type="button" onClick={item.onSelect} className={cn('relative shrink-0', HIT_AREA_BEFORE)}>
            <Badge variant="glass" className="cursor-pointer hover:bg-[var(--material-thick-background)]">
              {item.paid && <Coins className="size-3" aria-label="유료" />}
              {item.label}
            </Badge>
          </button>
        ) : (
          <Badge key={item.id} variant="glass" className="shrink-0">
            {item.label}
          </Badge>
        ),
      )}
    </div>
  )
}
