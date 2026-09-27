// MapScreen 전용 순수 함수·훅. 부품(components/*)은 손대지 않고, 화면 조립에서만 쓰는
// "여러 store/타입을 엮는" 계산을 여기 모은다(발주서 5절 "부품은 props로만 데이터를 받는다"
// 원칙을 지키면서, 그 props를 누가 계산하느냐의 문제 — 여기서는 화면(MapScreen)이 한다).

import { useEffect, useRef, useState } from 'react'

import { CAST, CODE_ONLY_STAGES, STAGE_DEFAULT_MESSAGE } from '@/lib/cast'
import { nearestPointOnPolyline } from '@/lib/geo'

import type { RouteSummaryDeviation } from '@/components/route/RouteSummary'
import type { Answer, EchoChip, EvidenceItem, Place, PlanCondition, RouteData, StageName } from '@/lib/api/types'
import type { StageInfo } from '@/lib/store/turnStore'
import type { RefObject } from 'react'

// ---------------------------------------------------------------------------
// 화면 폭
// ---------------------------------------------------------------------------

/** HistoryPanel 내부의 useIsNarrow와 같은 기준(768px, 발주서 4절 반응형 3단). */
export function useIsNarrow(breakpointPx = 768): boolean {
  const [narrow, setNarrow] = useState(() => (typeof window === 'undefined' ? false : window.innerWidth < breakpointPx))
  useEffect(() => {
    if (typeof window === 'undefined') return
    const mq = window.matchMedia(`(max-width: ${breakpointPx - 1}px)`)
    const onChange = () => setNarrow(mq.matches)
    onChange()
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [breakpointPx])
  return narrow
}

export type Breakpoint = 'narrow' | 'medium' | 'wide'

/**
 * 반응형 3단(발주서 4절): 좁음(<768) · 중간(768~1023, 목록 접힘 기본) · 넓음(1024+).
 * useIsNarrow와 기준을 맞췄다.
 */
export function useBreakpoint(): Breakpoint {
  const [bp, setBp] = useState<Breakpoint>(() => {
    if (typeof window === 'undefined') return 'wide'
    const w = window.innerWidth
    return w < 768 ? 'narrow' : w < 1024 ? 'medium' : 'wide'
  })
  useEffect(() => {
    if (typeof window === 'undefined') return
    const compute = () => {
      const w = window.innerWidth
      setBp(w < 768 ? 'narrow' : w < 1024 ? 'medium' : 'wide')
    }
    compute()
    window.addEventListener('resize', compute)
    return () => window.removeEventListener('resize', compute)
  }, [])
  return bp
}

/**
 * 떠 있는 모듈(목록창·카드 뭉치·명령창)의 실제 크기를 잰다(고정값 금지 — 수정 발주
 * 2단계, 감독 지적). ref가 가리키는 요소의 크기가 바뀔 때마다(내용이 바뀌거나 창 크기가
 * 바뀌거나) 다시 잰다. ref 자체는 항상 같은 DOM 노드를 가리키는 감싸는 div여야 한다
 * (조건부로 마운트/언마운트되는 요소면 크기가 0으로 잡힌다).
 */
export function useElementRect(ref: RefObject<HTMLElement | null>): DOMRect | null {
  const [rect, setRect] = useState<DOMRect | null>(null)
  const frame = useRef<number | null>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) {
      setRect(null)
      return
    }
    const update = () => {
      if (frame.current != null) cancelAnimationFrame(frame.current)
      frame.current = requestAnimationFrame(() => setRect(el.getBoundingClientRect()))
    }
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    window.addEventListener('resize', update)
    window.addEventListener('scroll', update, true)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', update)
      window.removeEventListener('scroll', update, true)
      if (frame.current != null) cancelAnimationFrame(frame.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref.current])

  return rect
}

export interface MapPaddingRects {
  /** 목록창(ResultsListPanel)을 감싼 div의 실측 rect. 안 보이면 null. */
  list: DOMRect | Pick<DOMRect, 'top' | 'right' | 'bottom' | 'left'> | null
  /** 명령창(DockSlot)을 감싼 div의 실측 rect. */
  dock: DOMRect | Pick<DOMRect, 'top' | 'right' | 'bottom' | 'left'> | null
}

export interface MapPaddingInput extends MapPaddingRects {
  breakpoint: Breakpoint
  viewportHeight: number
  viewportWidth: number
  /** 지도 영역 오른쪽 위 ControlSlot(줌·전체보기·내위치·테마) 너비 — 목록창 바로 왼쪽에 붙어 있어 같이 피한다. */
  controlsWidth: number
}

export interface MapPaddingResult {
  top: number
  right: number
  bottom: number
  left: number
}

/**
 * 늘 떠 있는 모듈(목록창·명령창·조작 열)의 실측 크기로 지도 여백을 계산한다.
 *
 * 하린 지시(2026-09-27)로 가운데 카드 뭉치는 이제 "마커를 눌렀을 때만" 뜬다 — 늘 있는 게
 * 아니므로 여기(지도에 걸어 두는 여백)에는 넣지 않는다. 여기에 넣으면 카드를 열고 닫을 때마다
 * 지도가 통째로 옮겨 간다. 카드가 떠 있는 동안 맨 위 카드 마커가 가려지면 화면 조립이
 * 그때그때 지도를 옮긴다(MapScreen panToFreeArea). 답변 전 작업 무대도 같은 이유로 빼고,
 * 결과에 맞추는 순간에만 MapStage fitObstaclePadding으로 더한다.
 *
 * 넓은/중간 화면: 목록창은 오른쪽이고(찜으로 넘긴 카드가 그리로 날아간다), 조작 열은 그 바로
 * 왼쪽에 붙는다. 목록창이 접혀 있으면 머리줄 폭만 잡힌다.
 * 좁은 화면: 명령창·목록 시트가 전부 아래에 쌓이므로 아래 여백만 크게 잡는다.
 */
export function computeMapPadding(input: MapPaddingInput): MapPaddingResult {
  const { list, dock, breakpoint, viewportHeight, viewportWidth, controlsWidth } = input

  if (breakpoint === 'narrow') {
    const bottom = Math.max(dock ? viewportHeight - dock.top : 0, list ? viewportHeight - list.top : 0)
    return { top: 72, right: 16, bottom: bottom + 12, left: 16 }
  }

  const listLeft = list ? list.left : viewportWidth
  const bottom = dock ? viewportHeight - dock.top : 0
  return { top: 72, right: viewportWidth - listLeft + controlsWidth + 24, bottom: bottom + 16, left: 16 }
}

export interface ScreenRect {
  top: number
  right: number
  bottom: number
  left: number
}

/**
 * 카드 뭉치가 떠 있을 때 마커를 보여 줄 빈자리 한가운데(화면 좌표). 넓은/중간 화면은 카드 왼쪽
 * 띠와 카드 오른쪽 띠(목록창·조작 열 왼쪽까지) 중 넓은 쪽, 좁은 화면은 카드 위 띠.
 */
export function computeFreeSpotBesideDeck(viewport: ScreenRect, padding: MapPaddingResult, deck: ScreenRect, narrow: boolean): { x: number; y: number } {
  const top = viewport.top + padding.top
  const bottom = viewport.bottom - padding.bottom
  const left = viewport.left + padding.left
  const right = viewport.right - padding.right
  if (narrow) {
    return { x: (left + right) / 2, y: (top + Math.max(top, deck.top - 12)) / 2 }
  }
  const leftStrip = deck.left - left
  const rightStrip = right - deck.right
  const x = leftStrip >= rightStrip ? (left + deck.left) / 2 : (deck.right + right) / 2
  return { x, y: (top + bottom) / 2 }
}

/** 점이 사각형(여유 margin 포함) 안에 있는지. */
export function isPointInRect(point: { x: number; y: number }, rect: ScreenRect, margin = 0): boolean {
  return point.x >= rect.left - margin && point.x <= rect.right + margin && point.y >= rect.top - margin && point.y <= rect.bottom + margin
}

/**
 * 좁은 화면 시트 안 목록의 최대 높이(px) — 명령창 아래 남은 높이로 가두고 안에서 스크롤
 * (검증 지적 2026-09-25 1번 — 예전엔 CSS grid의 1fr이 auto-height 부모 안에서는 "내용만큼
 * 자란다"는 뜻이라 실제로는 안 가둬져서 목록이 화면(844) 밖까지(y 446~1329) 늘어났다).
 *
 * dockHeight는 명령창(SearchDock) 자체의 실측 높이 — 시트가 열렸는지와 무관하게 항상 같다
 * (열림 여부에 따라 바뀌는 건 명령창의 화면상 "위치"이지 "높이"가 아니다). topReserve는
 * 위쪽 이해줄+안전영역이 쓰는 몫으로, computeMapPadding의 narrow top(72)과 같은 값을 쓴다 —
 * 둘 다 "위쪽 떠 있는 것들이 차지하는 몫"이라는 같은 근거이기 때문이다.
 */
export function computeNarrowListMaxHeight(viewportHeight: number, dockHeight: number, topReserve = 72, bottomMargin = 10): number {
  return Math.max(80, viewportHeight - topReserve - bottomMargin - dockHeight)
}

/** 경과 시간(초). startedAtMs가 null이면 0 — GuideProgress의 "N초 경과"에 쓴다. */
export function useElapsedSeconds(startedAtMs: number | null): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!startedAtMs) return
    // js-literals-ignore: 1초 폴링 틱(시계 갱신 주기) — 디자인 motion duration이 아니다.
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [startedAtMs])
  if (!startedAtMs) return 0
  return Math.max(0, Math.round((now - startedAtMs) / 1000))
}

// ---------------------------------------------------------------------------
// 말풍선 — AgentStage의 bubble prop 계산
// ---------------------------------------------------------------------------

export interface AgentBubbleContent {
  name: string | null
  text: string
  /** 답변이 도착해 있으면 눌러서 AnswerSheet를 연다. */
  clickable: boolean
}

/** 일하는 동안 진행 문구, 답변 도착 후에는 answer.summary(발주서 지시). */
export function computeAgentBubble(
  stages: Partial<Record<StageName, StageInfo>>,
  answerSummary: string | null,
): AgentBubbleContent | null {
  if (answerSummary) return { name: null, text: answerSummary, clickable: true }

  const workingCast = CAST.find((c) => stages[c.stage]?.status === 'working')
  if (workingCast) {
    return {
      name: workingCast.name,
      text: stages[workingCast.stage]?.message ?? STAGE_DEFAULT_MESSAGE[workingCast.stage],
      clickable: false,
    }
  }

  const workingCodeStage = CODE_ONLY_STAGES.find((s) => stages[s]?.status === 'working')
  if (workingCodeStage) {
    return { name: null, text: stages[workingCodeStage]?.message ?? STAGE_DEFAULT_MESSAGE[workingCodeStage], clickable: false }
  }

  return null
}

// ---------------------------------------------------------------------------
// 에코 칩
// ---------------------------------------------------------------------------

const ECHO_CHIP_EMOJI: Record<EchoChip['kind'], string> = {
  place: '📍',
  route: '↝',
  distance: '📏',
  time: '🕐',
  companion: '👥',
  category: '🏷️',
  condition: '❓',
}

export interface SimpleChipItem {
  id: string
  label: string
}

export function buildEchoChipItems(chips: EchoChip[]): SimpleChipItem[] {
  return chips.map((c, i) => ({ id: `echo-${i}-${c.text}`, label: `${ECHO_CHIP_EMOJI[c.kind] ?? ''} ${c.text}`.trim() }))
}

// ---------------------------------------------------------------------------
// 답변 조건 라벨 + 카드별 근거
// ---------------------------------------------------------------------------

/** understood.conditions(있으면 우선) + answer.conditions에서 id -> 사람이 읽는 라벨 지도를 만든다. */
export function buildConditionLabelMap(planConditions: PlanCondition[] | null | undefined, answer: Answer | null): Map<string, string> {
  const map = new Map<string, string>()
  for (const c of planConditions ?? []) {
    if (c.id) map.set(c.id, c.label)
  }
  if (answer) {
    for (const c of answer.conditions) {
      if (c.id && !map.has(c.id)) map.set(c.id, c.label)
    }
  }
  return map
}

export function buildNotesByPlaceId(answer: Answer | null): Record<string, string> {
  const map: Record<string, string> = {}
  if (!answer) return map
  for (const n of answer.placeNotes) map[n.placeId] = n.note
  return map
}

export interface LabeledEvidenceItem extends EvidenceItem {
  label?: string
}

export function buildEvidenceByPlaceId(answer: Answer | null, labelMap: Map<string, string>): Record<string, LabeledEvidenceItem[]> {
  const map: Record<string, LabeledEvidenceItem[]> = {}
  if (!answer) return map
  for (const entry of answer.placeEvidence) {
    map[entry.placeId] = entry.items.map((item) => ({ ...item, label: labelMap.get(item.conditionId) }))
  }
  return map
}

// ---------------------------------------------------------------------------
// 경로 이탈(결정한 장소 기준) — RouteSummary·MapLayerDeviationLine이 같이 쓴다
// ---------------------------------------------------------------------------

export interface ChosenDeviation {
  distanceMeters: number
  point: { lat: number; lng: number }
}

export function computeChosenDeviation(chosenPlace: Place | undefined, route: RouteData | null | undefined): ChosenDeviation | null {
  if (!chosenPlace || !route || chosenPlace.lat == null || chosenPlace.lng == null) return null
  const nearest = nearestPointOnPolyline({ lat: chosenPlace.lat, lng: chosenPlace.lng }, route.decodedPoints)
  if (!nearest) return null
  return { distanceMeters: nearest.distanceMeters, point: { lat: nearest.lat, lng: nearest.lng } }
}

export function toRouteSummaryDeviation(chosenPlace: Place | undefined, deviation: ChosenDeviation | null): RouteSummaryDeviation | null {
  if (!chosenPlace || !deviation) return null
  return { placeName: chosenPlace.displayName, distanceMeters: deviation.distanceMeters }
}

// ---------------------------------------------------------------------------
// 자가 점검 — 카드가 실제로 그린다고 등록한 필드(표시 누락 점검, README 7절 6행)
// ---------------------------------------------------------------------------

/** PlaceSwipeCard/PlaceDistance/PlaceOpenStatus/PlacePriceBadge/PlaceRating/PlaceMapLink가
 * 실제로 그리는 Place 필드 목록. 새 필드를 카드에 그리게 되면 여기도 같이 늘린다. */
export const RENDERED_PLACE_FIELDS: string[] = [
  'id',
  'displayName',
  'categoryCode',
  'categoryName',
  'categoryGroupName',
  'placeUrl',
  'provider',
  'photoUrl',
  'openNow',
  'closingWarning',
  'priceLevel',
  'rating',
  'reviewCount',
  'distance',
  'travelDistance',
  'travelDuration',
  'travelMode',
  'distanceFromStart',
  'lat',
  'lng',
]
