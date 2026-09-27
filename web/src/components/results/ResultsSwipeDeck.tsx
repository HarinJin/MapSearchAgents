// 카드 뭉치: 맨 위 1장 + 뒤 2장 겹침. 좌우로 끌어 110px({motion.swipeThreshold}) 넘게 끌면
// 넘어가고, 덜 끌면 제자리로 돌아온다. 묶음 마커를 열면 포커 패 부채꼴로 펼쳐진다
// (docs/wireframe-2026-09-24.md v3 0·3절, web/wireframes/map-shell.html의 drag()/fly()/layout()을
// React로 옮겼다). 실제 끌기는 framer-motion의 drag 제스처 대신 pointer 이벤트로 직접 다뤄
// "덜 끌면 복귀 / 넘으면 날아가기"의 목표 지점을 매 순간 우리가 정확히 통제한다.
//
// 데이터는 props로만 받는다 — 큐(queue)·찜·넘김 판단은 lib/store/resultsStore가, 이 부품은
// 그 결과를 받아 그리고 조작만 알린다.

import * as React from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { PlaceSwipeCard, type PlaceSwipeCardEvidenceEntry, type PlaceSwipeCardPlace } from '@/components/place/PlaceSwipeCard'
import { readableColor } from '@/components/place/contrastColor'
import { cn } from '@/lib/utils'
import { tokens } from '@/tokens/tokens'
import type { DistributionContext } from '@/lib/format'

const SWIPE_THRESHOLD = parseFloat(String(tokens.motion.swipeThreshold.value))
const CARD_W_MD = parseFloat(String(tokens.size.cardW.value))
const CARD_W_SM = parseFloat(String(tokens.size.cardWSm.value))
const DURATION_FLY = parseFloat(String(tokens.motion.duration.cardFly.value)) / 1000
const DURATION_RETURN = parseFloat(String(tokens.motion.duration.cardReturn.value)) / 1000

function parseCubicBezier(css: string): [number, number, number, number] {
  const match = css.match(/cubic-bezier\(([^)]+)\)/)
  if (!match) return [0.2, 0.8, 0.2, 1]
  const parts = match[1].split(',').map((n) => parseFloat(n.trim()))
  return [parts[0] ?? 0.2, parts[1] ?? 0.8, parts[2] ?? 0.2, parts[3] ?? 1]
}
const EASE_STANDARD = parseCubicBezier(String(tokens.motion.easing.standard.value))
const EASE_FLY_OUT = parseCubicBezier(String(tokens.motion.easing.flyOut.value))

interface Layout {
  x: number
  y: number
  rotate: number
  scale: number
}

function layoutFor(depth: number, total: number, fan: boolean, cardWidth: number): Layout {
  if (fan) {
    const mid = (total - 1) / 2
    const k = total - 1 - depth - mid
    return { x: k * cardWidth * 0.34, y: Math.abs(k) * 12, rotate: k * 12, scale: 0.9 }
  }
  return { x: 0, y: depth * -10, rotate: depth ? (depth % 2 ? -3 : 3) : 0, scale: 1 - depth * 0.04 }
}

interface ExitTarget {
  x: number
  y: number
  rotate: number
  scale: number
}

export interface ResultsSwipeDeckProps {
  /** 큐(queue) 안 id를 찾기 위한 전체 장소 목록. */
  places: PlaceSwipeCardPlace[]
  /** id 순서 — [0]이 맨 위 카드(lib/store/resultsStore의 queue). */
  queue: string[]
  /** 목록·마커와 같은 번호를 매기는 기준(lib/store/resultsStore의 order — 정렬을 바꿔도 안 변하는
   * 고정 순번). 없으면 places 배열 순서로 번호를 매긴다(감독 수정 발주 3번 — queue 기준 번호는
   * 카드를 넘길수록 앞 장소들이 계속 1번으로 당겨져 목록·마커 번호와 어긋났다). */
  order?: string[]
  /** 묶음 마커를 열어 포커 패 부채꼴로 펼친 상태인지. */
  fan?: boolean
  /** fan일 때 "같은 곳에 N곳" 라벨. 없으면 펼쳐진 카드 수를 쓴다. */
  clusterCount?: number
  /** "전체 카드로" — 묶음 닫기. */
  onCloseFan?: () => void
  onLike: (id: string) => void
  onPass: (id: string) => void
  onTopChange?: (id: string | null) => void
  /** 찜 칸·시트 손잡이 위치 — 오른쪽으로 넘긴 카드가 그리로 날아간다. */
  getLikeTargetRect?: () => DOMRect | null
  /** 끄는 동안의 가로 이동량(px). 캐릭터가 카드를 보게 하는 데 쓴다. */
  onDragProgress?: (dx: number) => void
  distributionCtx?: DistributionContext | null
  distanceMethod?: 'straight-line' | null
  notesByPlaceId?: Record<string, string>
  evidenceByPlaceId?: Record<string, PlaceSwipeCardEvidenceEntry[]>
  /** 답변(notesByPlaceId)이 아직 안 왔으면 카드에 이유 자리(스켈레톤)를 보여준다
   * (PlaceSwipeCard의 awaitingNote 계약 — 2단계 통합, 연결공이 배선). */
  awaitingNote?: boolean
  size?: 'md' | 'sm'
  /** 카드 밖 버튼(ResultsDeckActions의 ✕·♥)으로 넘길 때 — 끌어서 넘길 때와 같은 방향으로 날아가게
   * 이 부품에 요청한다(seq가 바뀔 때마다 한 번). dir 1 = 찜(오른쪽 목록창으로), -1 = 다음(왼쪽 밖으로). */
  swipeRequest?: { id: string; dir: 1 | -1; seq: number } | null
  className?: string
}

export function ResultsSwipeDeck({
  places,
  queue,
  order,
  fan = false,
  clusterCount,
  onCloseFan,
  onLike,
  onPass,
  onTopChange,
  awaitingNote = false,
  getLikeTargetRect,
  onDragProgress,
  distributionCtx,
  distanceMethod,
  notesByPlaceId,
  evidenceByPlaceId,
  size = 'md',
  swipeRequest,
  className,
}: ResultsSwipeDeckProps) {
  const prefersReducedMotion = useReducedMotion()
  const placesById = React.useMemo(() => new Map(places.map((p) => [p.id, p])), [places])
  const deckRef = React.useRef<HTMLDivElement>(null)
  const exitTargets = React.useRef(new Map<string, ExitTarget>())
  // 방금 넘긴 카드의 목적지. AnimatePresence의 custom으로 "사라지는 그 순간" 카드에 전해진다 —
  // exit 값을 렌더 때 읽어 두면 카드가 빠지는 렌더에 목적지가 아직 안 실려 늘 기본값(왼쪽)으로
  // 날아갔다(2026-09-27 검증 중 발견: 찜이 오른쪽 목록 대신 왼쪽으로 날아감).
  const lastExitRef = React.useRef<ExitTarget | null>(null)
  const pointerIdRef = React.useRef<number | null>(null)
  const startXRef = React.useRef(0)
  const [dragX, setDragX] = React.useState(0)
  const [isDragging, setIsDragging] = React.useState(false)
  const [pendingId, setPendingId] = React.useState<string | null>(null)
  const prevTopRef = React.useRef<string | null>(null)

  const cardWidth = size === 'sm' ? CARD_W_SM : CARD_W_MD
  const total = fan ? queue.length : Math.min(queue.length, 3)
  const visibleIds = queue.slice(0, total)
  const topId = queue[0] ?? null
  const numberSource = order ?? places.map((p) => p.id)

  React.useEffect(() => {
    if (prevTopRef.current !== topId) {
      prevTopRef.current = topId
      onTopChange?.(topId)
    }
  }, [topId, onTopChange])

  React.useEffect(() => {
    if (pendingId && !queue.includes(pendingId)) setPendingId(null)
  }, [pendingId, queue])

  function computeLikeExitTarget(): ExitTarget {
    const cardEl = deckRef.current
    const targetRect = getLikeTargetRect?.() ?? null
    if (!cardEl || !targetRect) return { x: 420, y: -40, rotate: -8, scale: 0.12 }
    const cardRect = cardEl.getBoundingClientRect()
    return {
      x: targetRect.left + 30 - (cardRect.left + cardRect.width / 2),
      y: targetRect.top + targetRect.height / 2 - (cardRect.top + cardRect.height / 2),
      rotate: -8,
      scale: 0.12,
    }
  }

  const trigger = React.useCallback(
    (id: string, dir: 1 | -1) => {
      const target = dir > 0 ? computeLikeExitTarget() : { x: -640, y: 0, rotate: -18, scale: 1 }
      exitTargets.current.set(id, target)
      lastExitRef.current = target
      setPendingId(id)
      setIsDragging(false)
      setDragX(0)
      onDragProgress?.(0)
      if (dir > 0) onLike(id)
      else onPass(id)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [onLike, onPass, onDragProgress],
  )

  React.useEffect(() => {
    if (!swipeRequest || swipeRequest.id !== topId || pendingId) return
    trigger(swipeRequest.id, swipeRequest.dir)
    // seq가 새 요청의 표시다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [swipeRequest?.seq])

  React.useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null
      if (target && ['INPUT', 'TEXTAREA'].includes(target.tagName)) return
      if (!topId || pendingId) return
      if (e.key === 'ArrowLeft') trigger(topId, -1)
      if (e.key === 'ArrowRight') trigger(topId, 1)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [topId, pendingId, trigger])

  function onPointerDown(e: React.PointerEvent) {
    if (pendingId) return
    pointerIdRef.current = e.pointerId
    startXRef.current = e.clientX
    setIsDragging(true)
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  function onPointerMove(e: React.PointerEvent) {
    if (pointerIdRef.current !== e.pointerId) return
    const dx = e.clientX - startXRef.current
    setDragX(dx)
    onDragProgress?.(dx)
  }
  function endDrag(e: React.PointerEvent) {
    if (pointerIdRef.current !== e.pointerId) return
    pointerIdRef.current = null
    setIsDragging(false)
    if (Math.abs(dragX) > SWIPE_THRESHOLD && topId) {
      trigger(topId, dragX > 0 ? 1 : -1)
    } else {
      setDragX(0)
      onDragProgress?.(0)
    }
  }

  const likeStamp = Math.max(0, Math.min(1, dragX / SWIPE_THRESHOLD))
  const passStamp = Math.max(0, Math.min(1, -dragX / SWIPE_THRESHOLD))

  if (visibleIds.length === 0) return null

  return (
    <div className={cn('pointer-events-auto flex flex-col items-center gap-2', className)}>
      {fan ? (
        <div className="flex items-center gap-2 text-caption1 text-label-secondary">
          <span>같은 곳에 {clusterCount ?? visibleIds.length}곳</span>
          <button
            type="button"
            onClick={onCloseFan}
            className="relative underline-offset-2 before:absolute before:-inset-2 before:content-[''] hover:underline"
            style={{ color: readableColor.systemBlue }}
          >
            전체 카드로
          </button>
        </div>
      ) : null}

      {/* absolute+inset 대신 grid로 모든 겹침 카드를 같은 칸에 놓는다 — 카드 높이가 이제 내용에
          맞춰 달라지므로(감독 수정 발주 4번), 이 칸도 고정 높이 대신 가장 큰 카드 높이로 저절로
          늘어난다. */}
      <div
        ref={deckRef}
        className="relative grid w-full"
        style={{ width: size === 'sm' ? 'var(--size-card-w-sm)' : 'var(--size-card-w)' }}
        role="group"
        aria-label="AI가 고른 장소 카드. 오른쪽으로 넘기면 찜, 왼쪽은 다음"
      >
        <AnimatePresence custom={lastExitRef.current}>
          {visibleIds.map((id, depthFromTop) => {
            const place = placesById.get(id)
            if (!place) return null
            const isTop = depthFromTop === 0
            const layout = layoutFor(depthFromTop, total, fan, cardWidth)
            const exitTarget = exitTargets.current.get(id)
            const liveDragX = isTop ? dragX : 0
            const liveRotate = layout.rotate + (isTop && isDragging ? dragX / 18 : 0)
            const displayIndex = numberSource.indexOf(id) + 1 || depthFromTop + 1

            return (
              <motion.div
                key={id}
                className={cn('[grid-area:1/1] w-full touch-none', isTop ? 'cursor-grab active:cursor-grabbing' : '')}
                style={{ zIndex: total - depthFromTop }}
                initial={false}
                animate={{ x: layout.x + liveDragX, y: layout.y, rotate: liveRotate, scale: layout.scale }}
                transition={
                  isTop && isDragging
                    ? { duration: 0 }
                    : prefersReducedMotion
                      ? { duration: 0 }
                      : { duration: DURATION_RETURN, ease: EASE_STANDARD }
                }
                custom={exitTarget ?? lastExitRef.current}
                variants={{
                  gone: (target: ExitTarget | null) =>
                    prefersReducedMotion
                      ? { opacity: 0, transition: { duration: 0 } }
                      : {
                          x: target?.x ?? -640,
                          y: target?.y ?? 0,
                          rotate: target?.rotate ?? -18,
                          scale: target?.scale ?? 1,
                          opacity: 0.4,
                          transition: { duration: DURATION_FLY, ease: EASE_FLY_OUT },
                        },
                }}
                exit="gone"
                onPointerDown={isTop ? onPointerDown : undefined}
                onPointerMove={isTop ? onPointerMove : undefined}
                onPointerUp={isTop ? endDrag : undefined}
                onPointerCancel={isTop ? endDrag : undefined}
              >
                <PlaceSwipeCard
                  place={place}
                  index={displayIndex}
                  note={notesByPlaceId?.[id]}
                  awaitingNote={awaitingNote && !notesByPlaceId?.[id]}
                  evidence={evidenceByPlaceId?.[id]}
                  distributionCtx={distributionCtx}
                  distanceMethod={distanceMethod}
                  size={size}
                />
                {isTop ? (
                  <>
                    <span
                      className="pointer-events-none absolute left-4 top-4 rounded-md border-2 border-label-primary bg-background-tertiary px-2.5 py-1 text-base font-extrabold text-label-primary"
                      style={{ opacity: likeStamp, transform: 'rotate(-12deg)' }}
                    >
                      찜!
                    </span>
                    <span
                      className="pointer-events-none absolute right-4 top-4 rounded-md border-2 border-label-primary bg-background-tertiary px-2.5 py-1 text-base font-extrabold text-label-primary"
                      style={{ opacity: passStamp, transform: 'rotate(12deg)' }}
                    >
                      다음
                    </span>
                  </>
                ) : null}
              </motion.div>
            )
          })}
        </AnimatePresence>
      </div>
    </div>
  )
}
