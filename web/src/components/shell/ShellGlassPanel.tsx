import * as React from 'react'

import { cn } from '@/lib/utils'

// 발주서 5절 shell: 유리 패널 공용 틀. 지도 위에 떠 있는 모든 모듈(SearchDock, ResultsListPanel,
// ControlSlot 등)이 이 재질 등급 중 하나를 쓴다. tokens.ts material.* — 저사양/투명도 줄이기 대체값은
// tokens.css의 [data-glass='off'], @media(prefers-reduced-transparency: reduce) 선택자가 값 자체를
// 불투명색으로 바꿔치기 때문에 이 부품은 항상 같은 CSS 변수만 참조하면 된다.
export type GlassTier = 'ultraThin' | 'thin' | 'regular' | 'thick'

const TIER_VAR: Record<GlassTier, string> = {
  ultraThin: 'ultra-thin',
  thin: 'thin',
  regular: 'regular',
  thick: 'thick',
}

export interface ShellGlassPanelProps extends React.ComponentProps<'div'> {
  /** 재질 등급(material.*). 기본은 regular. 답변 시트처럼 뒤를 많이 가릴 때만 thick을 쓴다. */
  tier?: GlassTier
  /** 모서리 반경 토큰 클래스(예: 'rounded-panel', 'rounded-sheet', 'rounded-chip'). 기본 rounded-panel. */
  radiusClassName?: string
  asChild?: boolean
}

/** 지도 위에 떠 있는 모든 유리 모듈의 공용 바탕. pointer-events는 이 안에서만 auto로 켠다
 * (ShellOverlayFrame의 빈 칸은 pointer-events:none이라 지도가 클릭을 받는다). */
export function ShellGlassPanel({ tier = 'regular', radiusClassName = 'rounded-panel', className, style, children, ...props }: ShellGlassPanelProps) {
  const v = TIER_VAR[tier]
  return (
    <div
      data-slot="shell-glass-panel"
      data-glass-tier={tier}
      className={cn('pointer-events-auto border shadow-elevation2', radiusClassName, className)}
      style={{
        background: `var(--material-${v}-background)`,
        borderColor: `var(--material-${v}-border)`,
        backdropFilter: `blur(var(--material-${v}-blur))`,
        WebkitBackdropFilter: `blur(var(--material-${v}-blur))`,
        ...style,
      }}
      {...props}
    >
      {children}
    </div>
  )
}
