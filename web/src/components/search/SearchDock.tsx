import * as React from 'react'
import { ArrowUp, History } from 'lucide-react'

import { Button } from '@/components/foundation/button'
import { ShellGlassPanel } from '@/components/shell/ShellGlassPanel'
import { cn } from '@/lib/utils'

import { SearchChipRow, type SearchChipRowItem } from './SearchChipRow'
import { SearchQueryField } from './SearchQueryField'

// 발주서 5절 search / 와이어프레임 3절 SearchDock. 명령창(가운데 아래) 전체 —
// ChipRow(에코→추천·결과 조정) + 입력줄(🕘 지난 질문 · 입력 · 보내기)로 이뤄진다.
// agentSlot은 명령창 윗변 왼쪽에 18px 걸쳐 앉는 자리(agent-overlap 토큰) — AgentStage(부품공 C의
// agent 그룹)가 여기 들어온다. 이 부품은 그 내용을 모르고 자리만 비워 둔다.
export interface SearchDockProps {
  chips: SearchChipRowItem[]
  chipsEmptyHint?: string
  value: string
  onChange: (value: string) => void
  onSubmit: () => void
  onOpenHistory: () => void
  busy?: boolean
  /** DockSlot 윗변 왼쪽에 18px 걸쳐 앉는 캐릭터 자리(부품공 C의 AgentStage). */
  agentSlot?: React.ReactNode
  className?: string
}

export function SearchDock({
  chips,
  chipsEmptyHint,
  value,
  onChange,
  onSubmit,
  onOpenHistory,
  busy = false,
  agentSlot,
  className,
}: SearchDockProps) {
  return (
    <div className={cn('relative w-full', className)}>
      {agentSlot && (
        <div
          className="pointer-events-none absolute left-1.5 z-float flex items-end"
          style={{ bottom: 'calc(100% - var(--size-agent-overlap))' }}
        >
          {agentSlot}
        </div>
      )}

      <ShellGlassPanel className="flex flex-col gap-s p-s">
        <SearchChipRow items={chips} emptyHint={chipsEmptyHint} leadingGap={!!agentSlot} />
        <div className="flex items-center gap-s">
          <Button
            type="button"
            variant="glass"
            size="icon"
            aria-label="지난 질문·즐겨찾기"
            onClick={onOpenHistory}
          >
            <History className="size-5" />
          </Button>
          <SearchQueryField
            value={value}
            onChange={onChange}
            onSubmit={onSubmit}
            busy={busy}
            className="flex-1"
          />
          <Button
            type="button"
            size="icon"
            aria-label="보내기"
            disabled={!value.trim()}
            onClick={onSubmit}
          >
            <ArrowUp className="size-5" />
          </Button>
        </div>
      </ShellGlassPanel>
    </div>
  )
}
