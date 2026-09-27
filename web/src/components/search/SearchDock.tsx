import * as React from 'react'
import { ArrowUp, History } from 'lucide-react'

import { Button } from '@/components/foundation/button'
import { ShellGlassPanel } from '@/components/shell/ShellGlassPanel'
import { cn } from '@/lib/utils'

import { SearchChipRow, type SearchChipRowItem } from './SearchChipRow'
import { SearchQueryField } from './SearchQueryField'

// 발주서 5절 search / 와이어프레임 3절 SearchDock. 명령창(가운데 아래) 전체 —
// [aboveSlot(추천 카드 줄)] → [agentSlot 줄(캐릭터, 명령창 윗변에 18px 걸침)] →
// [명령창 유리판: 손잡이·칩 줄·입력줄] 세로 순서로 쌓인다(검수 지적 2026-09-25 5번).
//
// 검수 지적 반영:
//  5. [높음] 예전엔 캐릭터를 순수 absolute로 띄워 위에 뭐가 오든 덮어썼다(추천 카드 줄과 겹침).
//     이제 agentSlot을 실제 flow 행(높이=캐릭터 키)으로 두고, 음수 margin-bottom(-18px)으로
//     아래 명령창 유리판 위에 정확히 18px만 걸치게 한다 — 위 aboveSlot은 이 행 위에서
//     자기 자리를 그대로 갖고 절대 가려지지 않는다.
//  2. [치명] 손잡이("결과 N · 찜 N")를 ShellSheet에서 이리로 옮겼다 — "지도 위에 따로 떠 있지
//     않고 명령창 유리판 안쪽 맨 위에 붙어야" 해서다(grabber prop, 좁은 화면에서만 보임).
//  11. [보통] 보내기 버튼 비활성 시 칠 배경을 fill-tertiary + 회색 화살표로.
export interface SearchDockGrabber {
  /** 예: "결과 15 · 찜 2". */
  label: string
  open: boolean
  onToggle: () => void
}

export interface SearchDockProps {
  /** 명령창 유리판 맨 위(좁은 화면에서만 보임) — 목록 시트를 여닫는 손잡이. 결과가 없으면
   * 호출부가 아예 안 넘기면 된다(손잡이 자체가 안 뜬다). */
  grabber?: SearchDockGrabber
  chips: SearchChipRowItem[]
  chipsEmptyHint?: string
  /** 명령창 위, 캐릭터보다 위에 오는 줄(추천 카드 등). 왼쪽 여백은 캐릭터 폭만큼 자동으로 둔다. */
  aboveSlot?: React.ReactNode
  value: string
  onChange: (value: string) => void
  onSubmit: () => void
  onOpenHistory: () => void
  busy?: boolean
  /** 캐릭터 자리(부품공 C의 AgentStage) — 자기 키만큼 실제 자리를 차지하고, 명령창 유리판
   * 위쪽 18px만 걸친다. */
  agentSlot?: React.ReactNode
  /** 답변 전 작업 무대(AgentWorkStage)처럼 캐릭터 자리가 캐릭터 한 명 키보다 클 때 — 자리 높이를
   * 내용만큼 늘리고 가운데 정렬한다. 캐릭터는 여전히 명령창 윗변에 18px 걸친다. */
  agentSlotTall?: boolean
  className?: string
}

export function SearchDock({
  grabber,
  chips,
  chipsEmptyHint,
  aboveSlot,
  value,
  onChange,
  onSubmit,
  onOpenHistory,
  busy = false,
  agentSlot,
  agentSlotTall = false,
  className,
}: SearchDockProps) {
  const canSend = value.trim().length > 0

  return (
    <div className={cn('flex w-full min-w-0 flex-col gap-float-gap', className)}>
      {aboveSlot && <div className="min-w-0 pl-[var(--size-char-lg-sm)] md:pl-[var(--size-char-lg)]">{aboveSlot}</div>}

      {agentSlot && (
        <div
          className={cn('relative z-float flex items-end', agentSlotTall ? 'justify-center' : 'pl-1.5')}
          style={{ height: agentSlotTall ? undefined : 'var(--size-char-lg-sm)', marginBottom: 'calc(-1 * var(--size-agent-overlap))' }}
        >
          {agentSlot}
        </div>
      )}

      <ShellGlassPanel className="flex w-full min-w-0 flex-col gap-s p-s">
        {grabber && (
          <button
            type="button"
            onClick={grabber.onToggle}
            aria-expanded={grabber.open}
            aria-label={grabber.open ? '목록 접기' : '목록 열기'}
            className="flex h-11 w-full flex-col items-center justify-center gap-xs text-caption1 text-text-secondary md:hidden"
          >
            <span className="h-1 w-9 rounded-full bg-separator" aria-hidden />
            <span>{grabber.label}</span>
          </button>
        )}

        <SearchChipRow items={chips} emptyHint={chipsEmptyHint} leadingGap={!!agentSlot} />

        <div className="flex min-w-0 items-center gap-s">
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
            disabled={!canSend}
            onClick={onSubmit}
            className={!canSend ? 'bg-fill-tertiary text-label-tertiary hover:bg-fill-tertiary disabled:opacity-100' : undefined}
          >
            <ArrowUp className="size-5" />
          </Button>
        </div>
      </ShellGlassPanel>
    </div>
  )
}
