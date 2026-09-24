import * as React from 'react'

import { cn } from '@/lib/utils'

import { ShellSheet } from './ShellSheet'

// 발주서 5절 shell / 와이어프레임 0·3·4절 "OverlayFrame". 화면 전체를 덮는 격자 틀 — 빈 칸은
// pointer-events:none이라 지도가 클릭을 받는다(각 슬롯의 실제 내용물은 ShellGlassPanel 등으로
// pointer-events:auto를 스스로 켜야 한다).
//
//  넓은 화면(lg, 1024+): 열 = 목록창{list-w} | 가운데 줄 minmax(0,1fr) | 조작, 행 = 위·가운데·아래.
//  중간(md, 768~1023): 목록창 폭만 {list-w-md}로 줄고 나머지는 넓은 화면과 같다(목록 접힘은
//    listCollapsed 값이 기본 true로 오는 것으로 어시블러가 처리 — 이 부품은 값을 그대로 따른다).
//  좁은 화면(<768): 한 열. 명령창+목록창은 ShellSheet 하나로 묶여 아래(3행)에 온다.
//
// DOM에는 dock·list가 한 번씩만 있어야 하므로(발주서 4절), dock·list는 이 부품이 직접 셀에
// 나눠 놓지 않고 항상 ShellSheet에 위임한다 — ShellSheet 자신이 좁은 화면에서는 진짜 grid로,
// 중간·넓은 화면에서는 display:contents로 바뀌며 두 자식을 알맞은 자리에 놓는다.
export interface ShellOverlayFrameProps {
  understood: React.ReactNode
  controls: React.ReactNode
  list: React.ReactNode
  deck: React.ReactNode
  dock: React.ReactNode
  listCollapsed: boolean
  sheetOpen: boolean
  onSheetOpenChange: (open: boolean) => void
  /**
   * ShellSheet 손잡이 문구(예: "결과 15 · 찜 2"). 목록·찜 개수는 resultsStore가 계산해 어시블러가
   * 넘긴다 — 발주서 원 설계엔 없던 prop이지만, ShellSheet가 이 값 없이는 손잡이를 그릴 수 없어
   * 추가했다(보고 참조).
   */
  grabberLabel: string
  className?: string
}

export function ShellOverlayFrame({
  understood,
  controls,
  list,
  deck,
  dock,
  listCollapsed,
  sheetOpen,
  onSheetOpenChange,
  grabberLabel,
  className,
}: ShellOverlayFrameProps) {
  return (
    <div
      data-list-collapsed={listCollapsed}
      className={cn(
        'pointer-events-none fixed inset-0 z-float grid grid-cols-1 grid-rows-[auto_1fr_auto] gap-float-gap',
        'pt-[calc(var(--space-float-inset)+env(safe-area-inset-top))]',
        'pr-[calc(var(--space-float-inset)+env(safe-area-inset-right))]',
        'pb-[calc(var(--space-float-inset)+env(safe-area-inset-bottom))]',
        'pl-[calc(var(--space-float-inset)+env(safe-area-inset-left))]',
        listCollapsed
          ? 'md:grid-cols-[auto_minmax(0,1fr)_auto]'
          : 'md:grid-cols-[var(--size-list-w-md)_minmax(0,1fr)_auto]',
        listCollapsed
          ? 'lg:grid-cols-[auto_minmax(0,1fr)_auto]'
          : 'lg:grid-cols-[var(--size-list-w)_minmax(0,1fr)_auto]',
        className,
      )}
    >
      {/* understood: 좁음(1열1행, 왼쪽 정렬, 컨트롤과 자리를 나눠 씀) / 중간·넓음(2열1행, 가운데) */}
      <div
        className="pointer-events-none col-start-1 row-start-1 flex min-w-0 justify-start md:col-start-2 md:justify-center"
        style={{ maxWidth: 'calc(100% - var(--size-hit-min) - (var(--space-float-gap) * 2))' }}
      >
        {understood}
      </div>

      {/* controls: 좁음(1열, 1~2행, 오른쪽 정렬) / 중간·넓음(3열, 1~2행) */}
      <div className="pointer-events-none col-start-1 row-span-2 row-start-1 flex flex-col items-end justify-self-end md:col-start-3">
        {controls}
      </div>

      {/* deck: 좁음(1열2행) / 중간·넓음(2열2행). 캐릭터가 dock 윗변에 걸치는 만큼 아래 여백을 둔다. */}
      <div className="pointer-events-none col-start-1 row-start-2 flex min-h-0 flex-col items-center justify-end gap-float-gap pb-[calc(var(--size-char-lg-sm)*0.55)] md:col-start-2 md:pb-[calc(var(--size-char-lg)*0.55)]">
        {deck}
      </div>

      <ShellSheet
        dock={dock}
        list={list}
        open={sheetOpen}
        onOpenChange={onSheetOpenChange}
        grabberLabel={grabberLabel}
        listCollapsed={listCollapsed}
      />
    </div>
  )
}
