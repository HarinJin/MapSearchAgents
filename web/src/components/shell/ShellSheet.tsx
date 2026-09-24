import * as React from 'react'

import { cn } from '@/lib/utils'

// 발주서 5절 shell / 와이어프레임 0·2·3절 "ShellSheet(좁은 화면에서 명령창 + 목록을 묶는 시트)".
// DOM에는 dock·list가 한 번씩만 있어야 하므로(발주서 4절), 이 부품이 두 자식을 한 번만 받아서
// 화면 폭에 따라 다르게 배치한다:
//  - 좁은 화면(<768): 이 컴포넌트 자신이 진짜 grid(행 2개: 손잡이+dock / list)가 되고,
//    grid-template-rows를 0fr↔1fr로 트랜지션해 시트를 연다(map-shell.html의 실제 기법 —
//    height 대신 grid-rows를 움직여 매 프레임 재배치를 피한다).
//  - 중간·넓은 화면(md 이상): 이 컴포넌트는 display:contents가 되어 스스로는 사라지고,
//    두 자식(dock-cell, list-cell)이 ShellOverlayFrame의 격자에 직접 놓인다
//    (dock=가운데 아래, list=왼쪽 전체 높이 또는 접히면 머리줄만).
export interface ShellSheetProps {
  dock: React.ReactNode
  list: React.ReactNode
  /** 좁은 화면에서 시트(목록)가 펼쳐져 있는지. */
  open: boolean
  onOpenChange: (open: boolean) => void
  /** 손잡이 문구. 예: "결과 15 · 찜 2". 결과가 없으면 "결과 없음"처럼 호출부가 채운다. */
  grabberLabel: string
  /** 중간·넓은 화면에서 목록창이 머리줄만 남는 접힘 상태인지. */
  listCollapsed: boolean
  className?: string
}

export function ShellSheet({ dock, list, open, onOpenChange, grabberLabel, listCollapsed, className }: ShellSheetProps) {
  return (
    <div
      data-sheet-open={open}
      className={cn(
        'pointer-events-none col-start-1 row-start-3 grid grid-cols-1 transition-[grid-template-rows] duration-[var(--motion-duration-medium)] ease-standard',
        open ? 'grid-rows-[auto_1fr]' : 'grid-rows-[auto_0fr]',
        'md:contents',
        className,
      )}
    >
      {/* dock-cell: 좁음(시트 1행) / 중간·넓음(overlay 격자 col2·row3, 가운데 아래) */}
      <div className="pointer-events-none col-start-1 row-start-1 min-w-0 justify-self-center md:col-start-2 md:row-start-3 md:w-full">
        <button
          type="button"
          onClick={() => onOpenChange(!open)}
          aria-expanded={open}
          aria-label={open ? '목록 접기' : '목록 열기'}
          className="pointer-events-auto flex h-11 w-full flex-col items-center justify-center gap-xs text-caption1 text-label-secondary md:hidden"
        >
          <span className="h-1 w-9 rounded-full bg-separator" aria-hidden />
          <span>{grabberLabel}</span>
        </button>
        {dock}
      </div>

      {/* list-cell: 좁음(시트 2행, 접히면 숨김) / 중간·넓음(overlay 격자 col1, 접히면 1행만) */}
      <div
        className={cn(
          'pointer-events-none col-start-1 row-start-2 min-h-0 overflow-hidden',
          'md:pointer-events-auto md:col-start-1 md:row-start-1 md:row-span-3 md:overflow-visible',
          listCollapsed && 'md:row-span-1',
        )}
      >
        <div className="max-h-[46vh] min-h-0 md:h-full md:max-h-none">{list}</div>
      </div>
    </div>
  )
}
