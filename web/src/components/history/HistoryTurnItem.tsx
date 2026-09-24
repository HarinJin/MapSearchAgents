import type { HistoryEntry } from '@/lib/history/types'
import { formatRelativeTime } from '@/lib/format'
import { Button } from '@/components/foundation/button'
import { HIT_AREA_BEFORE } from '@/components/foundation/hit-area'
import { cn } from '@/lib/utils'

import { HistoryFavoriteToggle } from './HistoryFavoriteToggle'

// 발주서 5절 history / 계획서 2-6절. 한 줄(질문·상대 시각·결과 N곳·별·같은 질문 다시 보내기) —
// 누르면 펼치기(onExpand)로 그때의 카드 뭉치·지도를 API 재호출 없이 저장본 그대로 보여준다.
export interface HistoryTurnItemProps {
  entry: HistoryEntry
  onExpand: (id: string) => void
  onToggleFavorite: (id: string) => void
  onResend: (message: string) => void
  /** 상대 시각 계산 기준(테스트·스토리에서 고정 시각을 쓰기 위함). 기본 Date.now(). */
  now?: number
  className?: string
}

const KIND_LABEL: Record<HistoryEntry['kind'], string> = {
  search: '검색',
  refine: '좁히기',
  clarify: '되묻기',
}

export function HistoryTurnItem({ entry, onExpand, onToggleFavorite, onResend, now, className }: HistoryTurnItemProps) {
  const placesCount = entry.response?.places.length ?? null

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onExpand(entry.id)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') onExpand(entry.id)
      }}
      className={cn(
        // 검수 지적(2026-09-25) 6번 — flex라 오른쪽 칸(다시 보내기+별)이 패널 밖으로 잘렸다.
        // grid-cols-[1fr_auto]로 오른쪽 칸을 자기 콘텐츠 폭만큼만 예약해 항상 안쪽에 들어오게 한다.
        'grid w-full min-w-0 cursor-pointer grid-cols-[1fr_auto] items-start gap-s rounded-sm p-s text-left hover:bg-fill-tertiary',
        className,
      )}
    >
      <div className="min-w-0">
        <div className="flex items-center gap-xs text-caption2 text-text-secondary">
          <span>{KIND_LABEL[entry.kind]}</span>
          <span>·</span>
          <span>{formatRelativeTime(entry.timestamp, now)}</span>
        </div>
        <p className="truncate text-body">{entry.message}</p>
        <div className="mt-xs flex items-center gap-s text-footnote text-text-secondary">
          {placesCount != null ? <span>결과 {placesCount}곳</span> : <span>결과 없음</span>}
          {entry.chosen && <span>· 결정함</span>}
          {entry.guideUrl && <span>· 가이드 있음</span>}
        </div>
      </div>

      <div className="flex min-w-0 items-center gap-xs">
        <Button
          size="sm"
          variant="text"
          className={cn('relative', HIT_AREA_BEFORE)}
          onClick={(e) => {
            e.stopPropagation()
            onResend(entry.message)
          }}
        >
          다시 보내기
        </Button>

        <HistoryFavoriteToggle
          favorite={entry.favorite}
          onToggle={() => onToggleFavorite(entry.id)}
        />
      </div>
    </div>
  )
}
