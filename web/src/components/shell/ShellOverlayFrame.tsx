import * as React from 'react'

import { cn } from '@/lib/utils'

import { ShellSheet } from './ShellSheet'

// 발주서 5절 shell / 와이어프레임 0·3·4절 "OverlayFrame". 화면 전체를 덮는 격자 틀 — 빈 칸은
// pointer-events:none이라 지도가 클릭을 받는다.
//
//  넓은 화면(lg, 1024+): 열 = 지도 영역(나머지 전부) | 목록창{list-w}. 목록창은 오른쪽이다 —
//    카드를 오른쪽으로 넘기면(찜) 그 카드가 오른쪽 목록창의 찜 칸으로 날아가야 눈이 따라간다
//    (하린 지시 2026-09-27: 넘긴 방향과 UI 위치가 맞아야 한다). 조작(controls)은 지도 영역
//    오른쪽 위, 목록창 바로 왼쪽에 붙는다. 행 = 위·가운데·아래.
//  중간(md, 768~1023): 목록창 폭만 {list-w-md}로 줄고 나머지는 넓은 화면과 같다.
//  좁은 화면(<768): 한 열. 명령창+목록창은 ShellSheet 하나로 묶여 아래(3행)에 온다.
//
// DOM에는 dock·list가 한 번씩만 있어야 하므로(발주서 4절), dock·list는 이 부품이 직접 셀에
// 나눠 놓지 않고 항상 ShellSheet에 위임한다.
//
// 검수 지적(2026-09-25) 반영:
//  1. [치명] 클릭 통과 — 모든 슬롯 래퍼(pointer-events-none)에 `[&>*]:pointer-events-auto`를
//     달아 직접 자식(각 부품의 뿌리)을 강제로 auto로 켠다. 부품마다 스스로 켜는 것에 기대지 않는다.
//  3. [높음] 오른쪽 조작 열 — 예전엔 3번째 grid 열(auto 폭)이라 예산 배지가 나타나면 열 폭이
//     늘어나 가운데 줄이 움직였다. grid 열에서 아예 빼고 절대 배치(absolute, 항상 같은 자리)로
//     바꿔 가운데 줄(2번째 열, 목록창 오른쪽 남은 영역 전체)의 중심이 절대 흔들리지 않게 한다.
//  4. [높음] 목록 칸 높이 — 가운데 행을 `1fr`이 아니라 `minmax(0,1fr)`로 둬서, deck/dock 내용이
//     키가 커도 그 행이 화면 밖으로 안 넘치게(목록창은 이 행 높이만큼만 차지) 한다.
export interface ShellOverlayFrameProps {
  understood: React.ReactNode
  /** 지도 조작 버튼 + 예산 배지. 열이 아니라 오른쪽 위에 항상 같은 자리로 절대 배치된다. */
  controls: React.ReactNode
  list: React.ReactNode
  deck: React.ReactNode
  dock: React.ReactNode
  listCollapsed: boolean
  sheetOpen: boolean
  /** 결과가 하나도 없으면 좁은 화면에서 목록 칸을 아예 그리지 않는다(ShellSheet로 전달). */
  hasResults: boolean
  /** 떠서 열리는 알림(ShellNotice) 자리. 생략하면 호출부가 형제로 따로 그려도 된다(z-notice가
   * z-float보다 높아 어느 쪽이든 맨 위에 뜬다) — 굳이 안 써도 되는 선택 prop. */
  notice?: React.ReactNode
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
  hasResults,
  notice,
  className,
}: ShellOverlayFrameProps) {
  return (
    <div
      data-list-collapsed={listCollapsed}
      className={cn(
        'pointer-events-none fixed inset-0 z-float grid grid-cols-1 grid-rows-[auto_minmax(0,1fr)_auto] gap-float-gap',
        'pt-[calc(var(--space-float-inset)+env(safe-area-inset-top))]',
        'pr-[calc(var(--space-float-inset)+env(safe-area-inset-right))]',
        'pb-[calc(var(--space-float-inset)+env(safe-area-inset-bottom))]',
        'pl-[calc(var(--space-float-inset)+env(safe-area-inset-left))]',
        listCollapsed ? 'md:grid-cols-[minmax(0,1fr)_auto]' : 'md:grid-cols-[minmax(0,1fr)_var(--size-list-w-md)]',
        listCollapsed ? 'lg:grid-cols-[minmax(0,1fr)_auto]' : 'lg:grid-cols-[minmax(0,1fr)_var(--size-list-w)]',
        className,
      )}
    >
      {/* understood: 좁음(1열1행, 왼쪽 정렬) / 중간·넓음(1열1행, 지도 영역 가운데) */}
      <div
        className="pointer-events-none col-start-1 row-start-1 flex min-w-0 justify-start [&>*]:pointer-events-auto md:justify-center"
        style={{ maxWidth: 'calc(100% - var(--size-hit-min) - (var(--space-float-gap) * 2))' }}
      >
        {understood}
      </div>

      {/* controls: 좁음 — 화면 오른쪽 위 같은 자리(절대 배치). 중간·넓음 — 지도 영역(1열) 1~2행을
          겹쳐 차지하고 오른쪽 위로 붙는다(목록창 바로 왼쪽). 유연한 행(2행)에 걸친 칸은 행 높이
          계산에 안 들어가서, 조작 열이 길어져도 가운데 줄 높이·중심을 밀지 않는다(검수 지적 3번). */}
      <div
        className={cn(
          'pointer-events-none absolute flex flex-col items-end [&>*]:pointer-events-auto',
          'top-[calc(var(--space-float-inset)+env(safe-area-inset-top))]',
          'right-[calc(var(--space-float-inset)+env(safe-area-inset-right))]',
          'md:static md:col-start-1 md:row-span-2 md:row-start-1 md:self-start md:justify-self-end',
        )}
      >
        {controls}
      </div>

      {/* deck: 좁음(1열2행) / 중간·넓음(1열2행, 목록창 왼쪽 지도 영역의 정가운데).
          캐릭터가 dock 윗변에 걸치는 만큼 아래 여백을 둔다. 시트가 열려 있으면(좁은 화면만)
          카드 뭉치를 visibility로 숨긴다(도면 0절 — 시트 열리면 카드 뭉치는 잠시 숨긴다). */}
      <div
        className={cn(
          'pointer-events-none col-start-1 row-start-2 flex min-h-0 flex-col items-center justify-end gap-float-gap pb-[calc(var(--size-char-lg-sm)*0.55)] [&>*]:pointer-events-auto md:pb-[calc(var(--size-char-lg)*0.55)]',
          hasResults && sheetOpen && 'max-md:invisible',
        )}
      >
        {deck}
      </div>

      <ShellSheet dock={dock} list={list} open={sheetOpen} hasResults={hasResults} listCollapsed={listCollapsed} />

      {notice && (
        <div className="pointer-events-none absolute inset-x-0 top-0 flex justify-center [&>*]:pointer-events-auto">
          {notice}
        </div>
      )}
    </div>
  )
}
