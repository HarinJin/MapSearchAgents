import * as React from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { AlertTriangle, Info, XCircle } from 'lucide-react'

import { HIT_AREA_BEFORE } from '@/components/foundation/hit-area'
import { cn } from '@/lib/utils'
import { motion as motionTokens } from '@/tokens/tokens'

import { ShellGlassPanel } from './ShellGlassPanel'

// 발주서 5절 shell / 와이어프레임 "떠서 열리는 것: ShellNotice(흐름 안 막는 알림)".
// 예: 기록 저장 실패, 점검 보고 429 등 — 화면을 막지 않고 위에서 쌓였다 스스로 사라진다
// (발주서 6절 3번 "화면이 튀지 않게 한다"와 같은 원칙). 실제 타이머·store 관리는 부모가 하지 않고
// 이 부품이 durationMs만큼 기다렸다 onDismiss를 부른다(부품은 데이터를 props로만 받되, 화면 전용
// 타이머는 렌더링 세부동작이라 부품이 들고 있어도 "서버·가게 직접 접근" 금지 규칙과 무관하다).
export type ShellNoticeTone = 'info' | 'warning' | 'error'

export interface ShellNoticeItem {
  id: string
  message: string
  tone?: ShellNoticeTone
  /** ms. 0이면 사라지지 않고 onDismiss를 눌러야만 없어진다. 기본 4000. */
  durationMs?: number
}

export interface ShellNoticeProps {
  notices: ShellNoticeItem[]
  onDismiss: (id: string) => void
  className?: string
}

// check:js-literals 지적(2026-09-25) — 단위 없는 생 숫자 대신 motion.duration 토큰에서 읽는다
// (프레이머 모션 transition은 초 단위라 ms 토큰을 1000으로 나눈다). "즉각 반응"이 reduced-motion
// 대체 페이드의 취지와 맞아 short 토큰을 쓴다.
const REDUCED_MOTION_FADE_S = parseFloat(String(motionTokens.duration.short.value)) / 1000

const TONE_ICON: Record<ShellNoticeTone, React.ComponentType<{ className?: string }>> = {
  info: Info,
  warning: AlertTriangle,
  error: XCircle,
}

const TONE_TEXT_CLASS: Record<ShellNoticeTone, string> = {
  info: 'text-label-primary',
  warning: 'text-system-orange',
  error: 'text-system-red',
}

function NoticeRow({ item, onDismiss }: { item: ShellNoticeItem; onDismiss: (id: string) => void }) {
  const reduceMotion = useReducedMotion()
  const duration = item.durationMs ?? 4000

  React.useEffect(() => {
    if (duration <= 0) return
    const t = setTimeout(() => onDismiss(item.id), duration)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.id, duration])

  const tone = item.tone ?? 'info'
  const Icon = TONE_ICON[tone]

  return (
    <motion.div
      layout
      initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -16, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -12, scale: 0.96 }}
      transition={reduceMotion ? { duration: REDUCED_MOTION_FADE_S } : motionTokens.spring.characterEnter.value}
    >
      <ShellGlassPanel
        tier="thick"
        radiusClassName="rounded-chip"
        className="flex max-w-sm items-center gap-s px-m py-s text-sm"
        role={tone === 'error' ? 'alert' : 'status'}
      >
        <Icon className={cn('size-4 shrink-0', TONE_TEXT_CLASS[tone])} />
        <span className="min-w-0 flex-1 text-label-primary">{item.message}</span>
        <button
          type="button"
          aria-label="알림 닫기"
          onClick={() => onDismiss(item.id)}
          className={cn('relative shrink-0 text-label-tertiary hover:text-label-primary', HIT_AREA_BEFORE)}
        >
          ✕
        </button>
      </ShellGlassPanel>
    </motion.div>
  )
}

/** 화면 위 가운데(안전 영역 위)에 쌓이는 알림 스택. z-notice(겹침 맨 위). */
export function ShellNotice({ notices, onDismiss, className }: ShellNoticeProps) {
  if (!notices.length) return null
  return (
    <div
      className={cn(
        'pointer-events-none fixed inset-x-0 top-0 z-notice flex flex-col items-center gap-s pt-[calc(var(--space-float-inset)+env(safe-area-inset-top))]',
        className,
      )}
    >
      <div className="pointer-events-auto flex flex-col items-center gap-s">
        <AnimatePresence initial={false}>
          {notices.map((n) => (
            <NoticeRow key={n.id} item={n} onDismiss={onDismiss} />
          ))}
        </AnimatePresence>
      </div>
    </div>
  )
}
