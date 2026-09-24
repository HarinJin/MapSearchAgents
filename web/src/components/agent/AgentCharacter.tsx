// 캐릭터(머리 그림 + 코드로 그리는 눈). 발주서 5절 agent: "eye-rig.js를 React로, 상태
// 6가지·따라보기·destroy". 캐릭터 데이터(이름·머리 그림·얼굴 자리 값)는 lib/cast.ts에서
// props로만 받는다 — 부품 안에서 CAST 배열을 새로 만들지 않는다.
import { useEffect, useRef } from 'react'

import { cn } from '@/lib/utils'

import { createEyeRig } from './eyeRig'
import { usePrefersReducedMotion } from './usePrefersReducedMotion'

import type { CastMember } from '@/lib/cast'
import type { EyeRigHandle, EyeRigStateName, FollowPoint } from './eyeRig'

export type { EyeRigStateName as AgentEyeState } from './eyeRig'

export type AgentCharacterSize = 'lg' | 'lg-sm' | 'sm'

export interface AgentCharacterProps {
  /** lib/cast.ts CAST에서 고른 캐릭터 하나(id·이름·머리 그림·얼굴 자리 값). */
  cast: CastMember
  state: EyeRigStateName
  size?: AgentCharacterSize
  /** 화면 좌표(page 기준) — 맨 위 카드나 끌고 있는 카드를 바라볼 때(발주서 5절 "따라보기"). */
  lookAt?: FollowPoint | null
  className?: string
}

const SIZE_VAR: Record<AgentCharacterSize, string> = {
  lg: 'var(--size-char-lg)',
  'lg-sm': 'var(--size-char-lg-sm)',
  sm: 'var(--size-char-sm)',
}

export function AgentCharacter({ cast, state, size = 'lg', lookAt, className }: AgentCharacterProps) {
  const hostRef = useRef<HTMLDivElement | null>(null)
  const rigRef = useRef<EyeRigHandle | null>(null)
  const reducedMotion = usePrefersReducedMotion()

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    const rig = createEyeRig(host, { body: cast.body, face: cast.face, reducedMotion })
    rigRef.current = rig
    rig.set(state)
    return () => {
      rig.destroy()
      rigRef.current = null
    }
    // cast.id·reducedMotion이 바뀌면 통째로 다시 만든다(머리 그림·얼굴 자리 값이 캐릭터마다 다름).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cast.id, reducedMotion])

  useEffect(() => {
    rigRef.current?.set(state)
  }, [state])

  useEffect(() => {
    if (lookAt) rigRef.current?.follow(lookAt)
    else rigRef.current?.unfollow()
  }, [lookAt?.x, lookAt?.y])

  return (
    <div
      ref={hostRef}
      role="img"
      aria-label={`${cast.name}(${cast.object}) — ${cast.job}`}
      data-agent-id={cast.id}
      data-agent-state={state}
      className={cn('relative shrink-0 select-none overflow-visible', className)}
      style={{ width: SIZE_VAR[size], height: SIZE_VAR[size] }}
    />
  )
}
