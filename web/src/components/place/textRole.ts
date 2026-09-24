// 와이어프레임 6절 타이포 역할(h3/body/annotation/caption) → tokens.ts typeRoleMap 실제 단계.
// var() 참조만 쓰므로 생 px 리터럴이 아니다(check:tokens 통과). place·results·guide 공용 내부 도우미.

import type { CSSProperties } from 'react'

const ROLE_STEP = {
  h3: 'title3',
  body: 'body',
  annotation: 'footnote',
  caption: 'caption1',
} as const

export type TextRole = keyof typeof ROLE_STEP

export function textRoleStyle(role: TextRole): CSSProperties {
  const step = ROLE_STEP[role]
  return {
    fontSize: `var(--type-${step}-size)`,
    lineHeight: `var(--type-${step}-line-height)`,
    letterSpacing: `var(--type-${step}-tracking)`,
    fontWeight: `var(--type-${step}-weight)`,
  }
}
