// 결과 목록창. 넓은 화면은 오른쪽 플로팅 패널(접으면 머리줄만), 좁은 화면은 명령창 아래 시트 안에
// 그대로 놓인다 — 폭·자리는 화면(MapScreen/ShellSheet)이 정하고, 이 부품은 내용만 맡는다
// (docs/wireframe-2026-09-24.md v3 0절, 발주서 5절).

import { ScrollArea } from '@/components/foundation/scroll-area'
import { Button } from '@/components/foundation/button'
import { HIT_AREA_BEFORE } from '@/components/foundation/hit-area'
import { ResultsSortToggle } from './ResultsSortToggle'
import { ResultsLikeZone, type ResultsLikeZonePlace } from './ResultsLikeZone'
import { ResultsListRow, type ResultsListRowStatus } from './ResultsListRow'
import { cn } from '@/lib/utils'
import type { SortKey } from '@/lib/store/resultsStore'
import type { ReactNode } from 'react'

export interface ResultsListPanelRow {
  id: string
  index: number
  displayName: string
  categoryName?: string | null
  distanceText?: string | null
  status: ResultsListRowStatus
  isTop: boolean
}

export interface ResultsListPanelProps {
  totalCount: number
  sort: SortKey
  onSortChange: (sort: SortKey) => void
  showRatingSort?: boolean
  routeSummarySlot?: ReactNode
  collapsed: boolean
  onToggleCollapse: () => void
  rows: ResultsListPanelRow[]
  onSelectRow: (id: string) => void
  likedPlaces: ResultsLikeZonePlace[]
  onChooseLiked: (id: string) => void
  staleVeil?: ReactNode
  className?: string
}

export function ResultsListPanel({
  totalCount,
  sort,
  onSortChange,
  showRatingSort = true,
  routeSummarySlot,
  collapsed,
  onToggleCollapse,
  rows,
  onSelectRow,
  likedPlaces,
  onChooseLiked,
  staleVeil,
  className,
}: ResultsListPanelProps) {
  return (
    <aside
      aria-label="검색 결과 목록"
      className={cn('pointer-events-auto flex min-h-0 flex-col overflow-hidden rounded-panel border', className)}
      style={{
        borderColor: 'var(--material-regular-border)',
        backgroundColor: 'var(--material-regular-background)',
        backdropFilter: `blur(var(--material-regular-blur))`,
      }}
    >
      {/* 감독 수정 발주 2번: 한 줄에 다 넣으면(제목+정렬+경로 요약+접기) 좁은 목록창 폭(300~340px)
          에서 정렬 라벨이 세로로 꺾인다 — 1줄(제목·정렬·접기) / 2줄(경로 요약)로 나눈다. */}
      <div className="flex flex-col gap-1.5 border-b p-3" style={{ borderColor: 'var(--color-separator)' }}>
        <div className="flex items-center gap-2">
          <b className="shrink-0 whitespace-nowrap text-body text-label-primary">결과 {totalCount}곳</b>
          {!collapsed ? <ResultsSortToggle value={sort} onChange={onSortChange} showRating={showRatingSort} /> : null}
          <Button variant="link" size="sm" className={cn('relative ml-auto shrink-0', HIT_AREA_BEFORE)} onClick={onToggleCollapse}>
            {collapsed ? '펼치기' : '접기'}
          </Button>
        </div>
        {!collapsed && routeSummarySlot ? <div className="min-w-0">{routeSummarySlot}</div> : null}
      </div>

      {!collapsed ? (
        <ScrollArea className="min-h-0 flex-1">
          <div className="flex flex-col gap-3 p-3">
            {staleVeil}
            <ResultsLikeZone places={likedPlaces} onChoose={onChooseLiked} />
            <ol className="flex flex-col gap-0.5">
              {rows.map((row) => (
                <ResultsListRow
                  key={row.id}
                  index={row.index}
                  displayName={row.displayName}
                  categoryName={row.categoryName}
                  distanceText={row.distanceText}
                  status={row.status}
                  isTop={row.isTop}
                  onSelect={() => onSelectRow(row.id)}
                />
              ))}
            </ol>
          </div>
        </ScrollArea>
      ) : null}
    </aside>
  )
}
