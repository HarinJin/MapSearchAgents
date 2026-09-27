// 답변 전 작업 무대. 하린 지시(2026-09-27): 질문을 보낸 뒤 답변이 나오기 전까지는 캐릭터를
// 크게 띄우고, 캐릭터들이 분주하게 일하는 모습과 "누가 누구에게 일을 넘기는지"를 말풍선과
// 꾸러미로 보여줘서 화면이 일하고 있다는 것을 묘사한다. 답변이 오면(또는 사용자가 지도를
// 만지기 시작하면) 화면 조립(MapScreen)이 이 무대를 치우고 명령창 위 작은 자리(AgentStage)로 돌아간다.
//
// 실제 흐름(turn-events.recorded.json): 통역사(understand)와 조언가(recommend)가 같이 시작 →
// 통역사가 끝나면 지도 검색(search·route, 코드 단계라 캐릭터 없음)이 돌고 → 찾은 장소를
// 검수원(verify)이 받아 조건을 확인 → 답변. 조언가는 옆에서 따로 일한다. 그래서 줄은
// [통역사] ─(지도 검색 꾸러미)→ [검수원] · [조언가] 순서다.
//
// 이 부품은 store를 모른다 — stages(turnStore.stages와 같은 모양)와 꾸러미 라벨만 props로 받는다.
import { useEffect, useRef, useState } from 'react'
import { FileText, MapPin } from 'lucide-react'
import { motion } from 'motion/react'

import { castById } from '@/lib/cast'
import { cn } from '@/lib/utils'
import { tokens } from '@/tokens/tokens'

import { AgentBubble } from './AgentBubble'
import { AgentCharacter } from './AgentCharacter'
import { usePrefersReducedMotion } from './usePrefersReducedMotion'

import type { CastId, CastMember } from '@/lib/cast'
import type { AgentStageStatus, AgentStagesMap } from './AgentStage'
import type { EyeRigStateName } from './eyeRig'
import type { ReactNode } from 'react'

const WORK_LOOP_S = parseFloat(String(tokens.motion.duration.workLoop.value)) / 1000
const HANDOFF_S = parseFloat(String(tokens.motion.duration.handoff.value)) / 1000
/** 방금 끝낸 캐릭터가 웃는 눈으로 있는 시간 — AgentStage의 PLEASED_HOLD_MS와 같은 뜻. */
const PLEASED_HOLD_MS = parseFloat(String(tokens.motion.duration.workLoop.value))

export interface AgentWorkStageProps {
  stages: AgentStagesMap
  /** 통역사가 지도 검색에 넘기는 꾸러미 이름 — 알아들은 조건 요약(예: "합정역 · 북카페"). */
  planLabel?: string | null
  /** 지도 검색이 찾은 장소 수 — 검수원에게 넘어가는 꾸러미 이름. */
  placesCount?: number | null
  /** 조언가가 챙긴 "이렇게도 물어볼 수 있어요" 수. */
  recommendationsCount?: number
  /** 좁은 화면(390 폭)용 크기. */
  compact?: boolean
  /** 무대 아래에 붙일 것(넓은 화면의 질문 방식 팁 카드 등). */
  footer?: ReactNode
  className?: string
}

type HandoffPhase = 'none' | 'plan' | 'places' | 'failed'

function statusOf(stages: AgentStagesMap, stage: keyof AgentStagesMap): AgentStageStatus {
  return stages[stage]?.status ?? 'idle'
}

function eyeStateFor(castId: CastId, status: AgentStageStatus, pleased: boolean): EyeRigStateName {
  if (status === 'working') return castId === 'interpreter' ? 'think' : 'work'
  if (status === 'failed') return 'sheepish'
  if (status === 'skipped') return 'skipped'
  if (status === 'done') return pleased ? 'pleased' : 'idle'
  return 'idle'
}

const STATUS_LABEL: Record<AgentStageStatus, string> = {
  idle: '기다리는 중',
  working: '일하는 중',
  done: '넘겼어요',
  failed: '막혔어요',
  skipped: '쉬어요',
}

export function AgentWorkStage({ stages, planLabel, placesCount, recommendationsCount = 0, compact = false, footer, className }: AgentWorkStageProps) {
  const reducedMotion = usePrefersReducedMotion()
  const interpreter = castById('interpreter')!
  const inspector = castById('inspector')!
  const advisor = castById('advisor')!

  const understand = statusOf(stages, 'understand')
  const search = statusOf(stages, 'search')
  const route = statusOf(stages, 'route')
  const verify = statusOf(stages, 'verify')
  const recommend = statusOf(stages, 'recommend')

  // 방금 끝낸 캐릭터는 잠깐 웃는 눈 — done으로 바뀐 순간을 기억한다.
  const [doneAt, setDoneAt] = useState<Partial<Record<CastId, number>>>({})
  const prevRef = useRef<Partial<Record<CastId, AgentStageStatus>>>({})
  const [, tick] = useState(0)
  useEffect(() => {
    const pairs: [CastId, AgentStageStatus][] = [['interpreter', understand], ['inspector', verify], ['advisor', recommend]]
    const next: Partial<Record<CastId, number>> = {}
    for (const [id, status] of pairs) {
      if (status === 'done' && prevRef.current[id] !== 'done') next[id] = Date.now()
      prevRef.current[id] = status
    }
    if (Object.keys(next).length) {
      setDoneAt((d) => ({ ...d, ...next }))
      const timer = window.setTimeout(() => tick((n) => n + 1), PLEASED_HOLD_MS + 50)
      return () => window.clearTimeout(timer)
    }
  }, [understand, verify, recommend])
  const isPleased = (id: CastId) => Date.now() - (doneAt[id] ?? 0) < PLEASED_HOLD_MS

  const mapSearchWorking = search === 'working' || route === 'working'
  const mapSearchDone = search === 'done'
  const handoff: HandoffPhase =
    search === 'failed' || route === 'failed' ? 'failed' : mapSearchDone ? 'places' : understand === 'done' ? 'plan' : 'none'

  // 지금 가장 바쁜 캐릭터 하나만 크게(없으면 파이프라인 순서상 다음 차례).
  const active: CastId | null =
    understand === 'working' ? 'interpreter' : verify === 'working' ? 'inspector' : recommend === 'working' && !mapSearchWorking ? 'advisor' : null

  const bubbleFor = (id: CastId, status: AgentStageStatus, stageKey: keyof AgentStagesMap): string | null => {
    const msg = stages[stageKey]?.message
    if (status === 'working' || status === 'failed') {
      if (id === 'inspector' && placesCount) return `${placesCount}곳 받았어요 · ${msg ?? '조건을 확인하는 중'}`
      return msg ?? null
    }
    if (status !== 'done') return null
    if (id === 'interpreter') return verify === 'idle' ? (msg ? `${msg} → 지도 검색에 넘겨요` : '알아들었어요 → 지도 검색에 넘겨요') : null
    if (id === 'inspector') return '확인 끝! 답변을 정리해요'
    if (id === 'advisor') return recommendationsCount > 0 ? `다른 질문 방식 ${recommendationsCount}개 챙겼어요` : '더 챙길 조건은 없어요'
    return null
  }

  const column = (cast: CastMember, status: AgentStageStatus, stageKey: keyof AgentStagesMap) => {
    const big = active === cast.id
    const size = big ? (compact ? 'work-sm' : 'work') : compact ? 'peer-sm' : 'peer'
    const widthVar = `var(--size-char-${size})`
    const text = bubbleFor(cast.id, status, stageKey)
    return (
      <div key={cast.id} className="flex min-w-0 flex-col items-center gap-xs" style={{ width: widthVar }} data-agent-column={cast.id}>
        {/* 말풍선 자리는 항상 비워 둬서 말풍선이 생기고 사라져도 캐릭터 줄이 들썩이지 않는다. */}
        <div className="flex min-h-[var(--size-hit-min)] w-full items-end justify-center">
          {text ? (
            <AgentBubble
              name={cast.name}
              text={text}
              className={cn('w-max shrink-0', compact ? 'max-w-[calc(var(--size-char-peer-sm)+1rem)]' : 'max-w-[calc(var(--size-char-peer)+2.5rem)]')}
            />
          ) : null}
        </div>
        <motion.div
          className={cn(status === 'idle' && 'opacity-50')}
          animate={status === 'working' && !reducedMotion ? { y: [0, -6, 0, -3, 0] } : { y: 0 }}
          transition={status === 'working' && !reducedMotion ? { duration: WORK_LOOP_S, repeat: Infinity, ease: 'easeInOut' } : { duration: 0 }}
        >
          <AgentCharacter cast={cast} state={eyeStateFor(cast.id, status, isPleased(cast.id))} size={size} dimShadow />
        </motion.div>
        <div className="flex flex-col items-center leading-tight">
          <span className="text-[var(--type-caption1-size)] font-semibold text-[var(--color-label-primary)]">{cast.name}</span>
          <span className="text-[var(--type-caption2-size)] text-[var(--color-label-secondary)]">{STATUS_LABEL[status]}</span>
        </div>
      </div>
    )
  }

  const searchMessage = stages.route?.status === 'working' ? stages.route.message : stages.search?.message
  const parcelLabel = handoff === 'places' ? `${placesCount ?? 0}곳` : handoff === 'failed' ? '못 찾았어요' : planLabel || '검색 계획'

  return (
    // 지도 위에서도 이름·말풍선이 읽히도록 얇은 유리판을 깐다.
    <section
      aria-label="에이전트들이 일하는 중"
      className={cn(
        'pointer-events-auto flex max-w-full flex-col items-center gap-s rounded-[var(--radius-card)] border border-[var(--material-thin-border)] bg-[var(--material-thin-background)] shadow-[var(--shadow-elevation1)] backdrop-blur-[var(--material-thin-blur)]',
        compact ? 'p-xs' : 'p-s',
        className,
      )}
    >
      <div className="flex items-stretch gap-xs">
        {column(interpreter, understand, 'understand')}

        {/* 지도 검색(코드 단계) — 캐릭터 없이 꾸러미가 선을 따라 건너간다. */}
        <div
          className="flex shrink-0 flex-col items-center justify-center gap-xs"
          style={{ width: compact ? 'calc(var(--size-hit-min) * 0.64)' : 'calc(var(--size-char-peer) * 0.8)' }}
          aria-label={mapSearchWorking ? `지도 검색: ${searchMessage ?? '장소를 찾는 중'}` : undefined}
        >
          <span
            className={cn(
              'rounded-full px-2 py-0.5 text-center text-[var(--type-caption2-size)] font-semibold',
              mapSearchWorking ? 'bg-[var(--color-fill-secondary)] text-[var(--color-label-primary)]' : 'text-[var(--color-label-tertiary)]',
            )}
          >
            {compact ? '🗺' : '🗺 지도 검색'}
          </span>
          <div className="relative h-6 w-full">
            <div className="absolute inset-x-0 top-1/2 border-t-2 border-dashed border-[var(--color-separator)]" />
            {mapSearchWorking && !reducedMotion ? (
              <motion.span
                className="absolute top-1/2 size-1.5 -translate-y-1/2 rounded-full bg-[var(--color-system-blue)]"
                animate={{ left: ['0%', '100%'] }}
                transition={{ duration: WORK_LOOP_S, repeat: Infinity, ease: 'linear' }}
              />
            ) : null}
            {handoff !== 'none' ? (
              <motion.span
                className={cn(
                  'absolute top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center gap-0.5 whitespace-nowrap rounded-full border px-1.5 py-0.5 text-[var(--type-caption2-size)] font-semibold shadow-[var(--shadow-elevation1)]',
                  handoff === 'failed'
                    ? 'border-[var(--color-system-red)] bg-[var(--color-background-tertiary)] text-[var(--color-system-red)]'
                    : 'border-[var(--color-separator)] bg-[var(--color-background-tertiary)] text-[var(--color-label-primary)]',
                )}
                initial={{ left: '0%', opacity: 0 }}
                animate={{ left: handoff === 'places' ? '100%' : '50%', opacity: 1 }}
                transition={{ duration: reducedMotion ? 0 : HANDOFF_S, ease: 'easeInOut' }}
              >
                {handoff === 'places' ? <MapPin className="size-3" aria-hidden /> : <FileText className="size-3" aria-hidden />}
                {compact && handoff === 'plan' ? null : <span className="max-w-[6rem] truncate">{parcelLabel}</span>}
              </motion.span>
            ) : null}
          </div>
          {!compact && mapSearchWorking && searchMessage ? (
            <span className="line-clamp-2 text-center text-[var(--type-caption2-size)] text-[var(--color-label-secondary)]">{searchMessage}</span>
          ) : null}
        </div>

        {column(inspector, verify, 'verify')}
        <div className={cn('w-px shrink-0 self-center border-l border-dashed border-[var(--color-separator)]', !compact && 'mx-xs')} style={{ height: 'var(--size-char-peer-sm)' }} aria-hidden />
        {column(advisor, recommend, 'recommend')}
      </div>
      {footer}
    </section>
  )
}
