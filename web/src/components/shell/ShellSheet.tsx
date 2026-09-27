import * as React from 'react'

import { cn } from '@/lib/utils'

// 발주서 5절 shell / 와이어프레임 0·2·3절 "ShellSheet(좁은 화면에서 명령창 + 목록을 묶는 시트)".
// DOM에는 dock·list가 한 번씩만 있어야 하므로(발주서 4절), 이 부품이 두 자식을 한 번만 받아서
// 화면 폭에 따라 다르게 배치한다:
//  - 좁은 화면(<768): 이 컴포넌트 자신이 진짜 grid(행 2개: dock / list)가 되고,
//    grid-template-rows를 0fr↔1fr로 트랜지션해 시트를 연다(map-shell.html의 실제 기법 —
//    height 대신 grid-rows를 움직여 매 프레임 재배치를 피한다).
//  - 중간·넓은 화면(md 이상): 이 컴포넌트는 display:contents가 되어 스스로는 사라지고,
//    두 자식(dock-cell, list-cell)이 ShellOverlayFrame의 격자에 직접 놓인다
//    (dock=지도 영역 가운데 아래, list=오른쪽 전체 높이 또는 접히면 머리줄만).
//
// 검수 지적(2026-09-25) 반영:
//  - 2번: 손잡이("결과 N · 찜 N")는 이제 이 부품이 그리지 않는다 — "지도 위에 따로 떠 있지 않고
//    명령창 유리판 안쪽 맨 위에 붙어야" 해서 SearchDock 쪽으로 옮겼다(SearchDock의 grabber prop).
//    그래서 onOpenChange·grabberLabel prop을 뺐다(더 필요 없음).
//  - 2번: dock-cell의 justify-self-center가 칩 내용 폭만큼 부풀던 버그 — w-full min-w-0로 고쳐
//    그리드 열(minmax(0,1fr))에 맞춰 늘어나게 하고, 칩 줄은 그 안에서 가로 스크롤하게 한다.
//  - 3번: 중간·넓은 화면에서 dock-cell을 그냥 w-full로 두면 목록창 오른쪽 남은 영역 전체
//    폭(예: 1100px)을 다 차지해 명령창이 화면 오른쪽 끝까지 늘어난다 — md 이상에서
//    max-w(--size-dock-w=560) + mx-auto로 가운데 정렬하고 그 이상은 안 늘어나게 한다.
//  - 2번: hasResults=false면 목록 칸 자체를 렌더링하지 않는다(결과 없을 때 빈 시트를 만들지 않음).
//  - 1번: 각 칸의 pointer-events-none이 자식에게 상속돼 버튼이 안 눌리던 문제 —
//    `[&>*]:pointer-events-auto`로 직접 자식(dock·list 내용물의 뿌리)을 강제로 auto로 켠다.
export interface ShellSheetProps {
  dock: React.ReactNode
  list: React.ReactNode
  /** 좁은 화면에서 시트(목록)가 펼쳐져 있는지. */
  open: boolean
  /** 결과가 하나도 없으면 목록 칸을 아예 그리지 않는다(호출부가 계산해서 넘긴다). */
  hasResults: boolean
  /** 중간·넓은 화면에서 목록창이 머리줄만 남는 접힘 상태인지. */
  listCollapsed: boolean
  className?: string
}

export function ShellSheet({ dock, list, open, hasResults, listCollapsed, className }: ShellSheetProps) {
  const expanded = hasResults && open
  return (
    <div
      data-sheet-open={expanded}
      className={cn(
        'pointer-events-none col-start-1 row-start-3 grid w-full min-w-0 grid-cols-1 transition-[grid-template-rows] duration-[var(--motion-duration-medium)] ease-standard',
        expanded ? 'grid-rows-[auto_1fr]' : 'grid-rows-[auto_0fr]',
        'md:contents',
        className,
      )}
    >
      {/* dock-cell: 좁음(시트 1행, 열 폭 전체) / 중간·넓음(overlay 격자 col1·row3, 지도 영역 가운데 아래) */}
      <div className="pointer-events-none col-start-1 row-start-1 w-full min-w-0 [&>*]:pointer-events-auto md:col-start-1 md:row-start-3 md:mx-auto md:w-full md:max-w-[var(--size-dock-w)]">
        {dock}
      </div>

      {/* list-cell: 좁음(시트 2행, 결과 없으면 안 그림) / 중간·넓음(overlay 격자 col2 = 오른쪽, 접히면 1행만) */}
      {hasResults && (
        <div
          className={cn(
            'pointer-events-none col-start-1 row-start-2 min-h-0 min-w-0 overflow-hidden [&>*]:pointer-events-auto',
            'md:col-start-2 md:row-start-1 md:row-span-3 md:min-h-0 md:overflow-hidden',
            listCollapsed && 'md:row-span-1',
          )}
        >
          {/* 검증 지적(2026-09-25) 1번 — 고정 46vh 대신 MapScreen이 명령창 실측 높이로 계산한
              max-height를 list 콘텐츠 자신(data-slot="list")이 이미 들고 있다. 여기서 또
              고정값을 씌우면 둘 중 작은 쪽이 이겨 계산이 무력화되니 이 칸은 그냥 통과시킨다. */}
          <div className="min-h-0 md:h-full">{list}</div>
        </div>
      )}
    </div>
  )
}
