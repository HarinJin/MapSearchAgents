// 캐릭터 무대. 발주서 5절 agent: "AgentStage". 계획서 11-2-3절 규칙을 그대로 따른다 —
// 지금 일하는 캐릭터 1명 크게 + 같이 일하는 캐릭터 0~2명 작게, 턴 사이에는 작은 캐릭터
// 하나가 쉬는 눈, 코드 단계(search·route·guide.collect·guide.page·reviews)만 돌 때는
// 캐릭터 없이 말풍선 문구만. 상태 매핑: working→work(통역사는 think), done→pleased 잠깐
// 후 idle, failed→sheepish, skipped→skipped.
//
// stages는 turnStore의 stage 상태 맵과 같은 모양이지만, 이 부품은 store를 모른다(발주서
// 5절 "부품은 props로만 데이터를 받는다") — 화면 조립(MapScreen)이 turnStore.stages를 그대로
// 넘겨준다.
import { useEffect, useRef, useState } from 'react'

import { CAST, isCodeOnlyStage } from '@/lib/cast'
import { cn } from '@/lib/utils'

import { AgentBubble } from './AgentBubble'
import { AgentCharacter } from './AgentCharacter'

import type { StageName } from '@/lib/api/types'
import type { CastId } from '@/lib/cast'
import type { AgentCharacterSize } from './AgentCharacter'
import type { EyeRigStateName, FollowPoint } from './eyeRig'

export type AgentStageStatus = 'idle' | 'working' | 'done' | 'failed' | 'skipped'

export interface AgentStageInfo {
  status: AgentStageStatus
  message?: string
  progress?: { done: number; total: number }
}

/** turnStore.stages와 같은 모양(Partial — 아직 안 온 단계는 없을 수 있다). */
export type AgentStagesMap = Partial<Record<StageName, AgentStageInfo>>

export interface AgentStageBubbleProps {
  name?: string | null
  text: string
}

export interface AgentStageProps {
  stages: AgentStagesMap
  bubble?: AgentStageBubbleProps | null
  onBubbleClick?: () => void
  /** 화면 좌표(page 기준) — 맨 위 카드나 끌고 있는 카드. 지금 캐릭터가 그쪽을 본다. */
  lookAt?: FollowPoint | null
  /** 좁은 화면에서는 char-lg-sm을 쓴다(와이어프레임 4절 AgentStage 표). 기본 lg. */
  primarySize?: Extract<AgentCharacterSize, 'lg' | 'lg-sm'>
  /** 캐릭터들이 답변 전 작업 무대(AgentWorkStage)로 나가 있는 동안 — 이 자리는 비워 둔다(같은 캐릭터가 두 번 보이지 않게). */
  away?: boolean
  className?: string
}

/** 완료 표시를 잠깐 보여주는 시간("완료 표시 후 잠시 뒤 쉬는 상태로", README 5절 상태 표현). */
const PLEASED_HOLD_MS = 1400

function eyeStateFor(castId: CastId, status: AgentStageStatus): EyeRigStateName {
  if (status === 'working') return castId === 'interpreter' ? 'think' : 'work'
  if (status === 'failed') return 'sheepish'
  if (status === 'skipped') return 'skipped'
  if (status === 'done') return 'pleased'
  return 'idle'
}

const STATUS_PRIORITY: Record<AgentStageStatus, number> = { working: 0, failed: 1, done: 2, skipped: 3, idle: 4 }

export function AgentStage({ stages, bubble, onBubbleClick, lookAt, primarySize = 'lg', away = false, className }: AgentStageProps) {
  const [pleasedUntil, setPleasedUntil] = useState<Partial<Record<CastId, number>>>({})
  const prevStatusRef = useRef<Partial<Record<CastId, AgentStageStatus>>>({})
  const lastActiveIdRef = useRef<CastId>(CAST[0].id)
  // 결과가 온 뒤(턴이 한 번이라도 진행된 뒤)에는 쉬는 캐릭터도 크게 두고 맨 위 카드를
  // 본다 — "아무 일도 없던 첫 화면"에서만 작게 둔다(검수 지시 5번).
  const hasEverBeenActiveRef = useRef(false)
  const [, forceTick] = useState(0)

  const statusKey = CAST.map((c) => stages[c.stage]?.status ?? 'idle').join('|')

  // done으로 막 바뀐 캐릭터는 잠깐 pleased(웃는 눈)로 보인 뒤 쉬는 상태로 넘어간다.
  useEffect(() => {
    const now = Date.now()
    let changed = false
    const next = { ...pleasedUntil }
    for (const cast of CAST) {
      const status = stages[cast.stage]?.status ?? 'idle'
      if (prevStatusRef.current[cast.id] !== 'done' && status === 'done') {
        next[cast.id] = now + PLEASED_HOLD_MS
        changed = true
      }
      prevStatusRef.current[cast.id] = status
    }
    if (changed) setPleasedUntil(next)
    // statusKey가 문자열로 상태 조합을 대표한다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusKey])

  // pleased 유지 시간이 지나면 다시 그려서 쉬는 상태로 넘긴다.
  useEffect(() => {
    const timers = Object.values(pleasedUntil).map((until) => window.setTimeout(() => forceTick((n) => n + 1), Math.max(0, until - Date.now()) + 30))
    return () => timers.forEach((t) => window.clearTimeout(t))
  }, [pleasedUntil])

  const now = Date.now()
  const entries = CAST.map((cast) => {
    const raw = stages[cast.stage]?.status ?? 'idle'
    const holding = (pleasedUntil[cast.id] ?? 0) > now
    const status: AgentStageStatus = raw === 'done' ? (holding ? 'done' : 'idle') : raw
    return { cast, status }
  })

  const visible = entries.filter((e) => e.status !== 'idle').sort((a, b) => STATUS_PRIORITY[a.status] - STATUS_PRIORITY[b.status])
  const primary = visible[0] ?? null
  const small = visible.slice(1, 3)

  if (primary) {
    lastActiveIdRef.current = primary.cast.id
    hasEverBeenActiveRef.current = true
  }

  const anyCodeStageWorking = (Object.keys(stages) as StageName[]).some(
    (stage) => isCodeOnlyStage(stage) && stages[stage]?.status === 'working',
  )

  const regime: 'active' | 'code-only' | 'resting' = primary ? 'active' : anyCodeStageWorking ? 'code-only' : 'resting'

  const restingCast = CAST.find((c) => c.id === lastActiveIdRef.current) ?? CAST[0]
  // 첫 화면(한 번도 안 움직였을 때)만 작게, 결과가 온 뒤 쉬는 중이면 그대로 크게 두고
  // 맨 위 카드를 본다(검수 지시 5번).
  const restingSize: AgentCharacterSize = hasEverBeenActiveRef.current ? primarySize : 'sm'

  if (away) return <div className={cn('flex items-end', className)} aria-hidden data-agent-stage="away" />

  return (
    // ShellOverlayFrame(부품공 A)이 조상에 pointer-events:none을 두므로 뿌리에서 다시 켠다(검수 지시 1번).
    // AgentStage 자신의 높이는 캐릭터 높이만큼만 — 말풍선은 같은 줄, 캐릭터 오른쪽 아래 정렬(검수 지시 5번).
    <div className={cn('pointer-events-auto flex items-end gap-2', className)}>
      {regime === 'active' && primary ? (
        <div className="flex items-end gap-1">
          <AgentCharacter cast={primary.cast} state={eyeStateFor(primary.cast.id, primary.status)} size={primarySize} lookAt={lookAt} dimShadow />
          {small.length > 0 ? (
            <div className="-ml-2 flex items-end gap-0.5">
              {small.map(({ cast, status }) => (
                <AgentCharacter key={cast.id} cast={cast} state={eyeStateFor(cast.id, status)} size="sm" dimShadow />
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
      {regime === 'resting' ? (
        <AgentCharacter cast={restingCast} state="idle" size={restingSize} lookAt={hasEverBeenActiveRef.current ? lookAt : null} dimShadow />
      ) : null}
      {bubble ? <AgentBubble name={bubble.name} text={bubble.text} onClick={onBubbleClick} /> : null}
    </div>
  )
}
