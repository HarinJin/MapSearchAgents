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

/** lg·lg-sm·sm은 명령창 위 자리, work·peer(+-sm)는 답변 전 작업 무대(AgentWorkStage) 자리. */
export type AgentCharacterSize = 'lg' | 'lg-sm' | 'sm' | 'work' | 'work-sm' | 'peer' | 'peer-sm'

export interface AgentCharacterProps {
  /** lib/cast.ts CAST에서 고른 캐릭터 하나(id·이름·머리 그림·얼굴 자리 값). */
  cast: CastMember
  state: EyeRigStateName
  size?: AgentCharacterSize
  /** 화면 좌표(page 기준) — 맨 위 카드나 끌고 있는 카드를 바라볼 때(발주서 5절 "따라보기"). */
  lookAt?: FollowPoint | null
  /**
   * 검색창 위에 걸터앉는 자리(AgentStage)에서는 발밑 그림자가 어색해서 흐리게 한다
   * (검수 지시 4번). 기본값 false(일반적인 둥실 그림자) — AgentStage가 자기 캐릭터에는
   * true를 넘긴다.
   */
  dimShadow?: boolean
  className?: string
}

const SIZE_VAR: Record<AgentCharacterSize, string> = {
  lg: 'var(--size-char-lg)',
  'lg-sm': 'var(--size-char-lg-sm)',
  sm: 'var(--size-char-sm)',
  work: 'var(--size-char-work)',
  'work-sm': 'var(--size-char-work-sm)',
  peer: 'var(--size-char-peer)',
  'peer-sm': 'var(--size-char-peer-sm)',
}

/** 걸터앉는 자리의 그림자 흐림 정도(검수 지시: "끄거나 opacity 0.15"). */
const SITTING_SHADOW_OPACITY = 0.15

export function AgentCharacter({ cast, state, size = 'lg', lookAt, dimShadow = false, className }: AgentCharacterProps) {
  const hostRef = useRef<HTMLDivElement | null>(null)
  const rigRef = useRef<EyeRigHandle | null>(null)
  const reducedMotion = usePrefersReducedMotion()

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    const rig = createEyeRig(host, {
      body: cast.body,
      face: cast.face,
      reducedMotion,
      shadowOpacity: dimShadow ? SITTING_SHADOW_OPACITY : 1,
    })
    rigRef.current = rig
    rig.set(state)
    return () => {
      rig.destroy()
      rigRef.current = null
    }
    // cast.id·reducedMotion·dimShadow가 바뀌면 통째로 다시 만든다(머리 그림·얼굴 자리 값이 캐릭터마다 다름).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cast.id, reducedMotion, dimShadow])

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
      // 작업 무대에서 "지금 일하는 캐릭터"가 바뀌면 크기가 부드럽게 바뀐다(동작 줄이기면 바로).
      className={cn('relative shrink-0 select-none overflow-visible', !reducedMotion && 'transition-[width,height] duration-[var(--motion-duration-medium)] ease-standard', className)}
      style={{
        width: SIZE_VAR[size],
        height: SIZE_VAR[size],
        // 머리 그림 안 투명 여백 때문에 실제 그려진 부분이 틀의 64~78%로 보이던 문제(검수 지시
        // 4번) — 원본 PNG는 그대로 두고(cast.ts도 안 바꿈) 박스 중심 기준으로 확대해 보정한다.
        // 눈(SVG)도 이 div 안에서 같이 확대되므로 얼굴 자리(%) 값을 다시 계산할 필요가 없다.
        transform: `scale(var(--character-head-scale-${cast.id}))`,
        transformOrigin: '50% 50%',
      }}
    />
  )
}
