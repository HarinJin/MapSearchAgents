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
  /** 가운데 카드 뭉치(DeckSlot 전체)를 감싼 div의 실측 rect. */
  deck: DOMRect | Pick<DOMRect, 'top' | 'right' | 'bottom' | 'left'> | null
  /** 명령창(DockSlot)을 감싼 div의 실측 rect. */
  dock: DOMRect | Pick<DOMRect, 'top' | 'right' | 'bottom' | 'left'> | null
}

export interface MapPaddingInput extends MapPaddingRects {
  breakpoint: Breakpoint
  listCollapsed: boolean
  viewportHeight: number
  /** 넓은/중간 화면에서 "목록창과 카드 뭉치 사이 빈 틈"과 "카드 뭉치 오른쪽 띠" 중 더 넓은
   * 쪽을 고르려면 화면 폭 자체가 필요하다(수정 발주 4단계). */
  viewportWidth: number
  /** 오른쪽 위 ControlSlot(줌·전체보기·내위치·예산배지) 너비 — 그 폭만큼도 피해야 한다. */
  controlsWidth: number
}

export interface MapPaddingResult {
  top: number
  right: number
  bottom: number
  left: number
}

/**
 * 떠 있는 모듈의 실측 크기로 지도 여백을 계산한다(수정 발주 2단계 "치명" 항목 — 예전에는
 * 고정값이라 가운데 카드 뒤로 마커 전부·경로선이 숨었다). 좁은 화면은 카드·명령창·목록(열려
 * 있으면)이 전부 아래쪽에 쌓이므로 padding.bottom만 크게 잡는다.
 *
 * 넓은/중간 화면 — 수정 발주 4단계 재설계: 카드 뭉치는 화면 가운데 어딘가에 "떠 있는" 것이지
 * 왼쪽 끝에 붙어 있는 게 아니다. 예전엔 항상 "카드 오른쪽까지 전부 제외"만 썼는데(카드가
 * 목록창에서 멀리 떨어져 있으면 그 사이 빈 틈까지 같이 버려짐), 실제 서버로 확인해 보니
 * 이 낭비가 반경 2km 검색에서 지도가 지나치게(서울 전역이 보일 만큼) 줌아웃되는 원인이었다
 * — fitBounds가 아주 좁은 오른쪽 띠 안에 4km 폭을 욱여넣으려 하면서 줌이 크게 줄었다.
 * 이제 "목록창 오른쪽 ~ 카드 왼쪽" 틈과 "카드 오른쪽 ~ 화면 끝(조작열 포함)" 띠 중 더 넓은
 * 쪽을 실제로 재서 고른다(발주서가 말한 "가장 큰 빈 직사각형").
 */
export function computeMapPadding(input: MapPaddingInput): MapPaddingResult {
  const { list, deck, dock, breakpoint, listCollapsed, viewportHeight, viewportWidth, controlsWidth } = input

  if (breakpoint === 'narrow') {
    const bottom = Math.max(
      deck ? viewportHeight - deck.top : 0,
      dock ? viewportHeight - dock.top : 0,
      list ? viewportHeight - list.top : 0,
    )
    return { top: 72, right: 16, bottom: bottom + 12, left: 16 }
  }

  const listRight = list && !listCollapsed ? list.right : 0
  const bottom = dock ? viewportHeight - dock.top : 0

  if (!deck) {
    return { top: 72, right: controlsWidth + 24, bottom: bottom + 16, left: listRight + 16 }
  }

  const rightStripWidth = viewportWidth - deck.right - controlsWidth
  const middleGapWidth = deck.left - listRight

  if (middleGapWidth > rightStripWidth) {
    // 목록창과 카드 사이 틈이 더 넓다 — 카드와 그 오른쪽 전부(조작열 포함)를 오른쪽에서 뺀다.
    return { top: 72, right: viewportWidth - deck.left + 16, bottom: bottom + 16, left: listRight + 16 }
  }

  // 카드 오른쪽 띠가 더 넓다(기존 방식) — 카드까지 전부 왼쪽에서 뺀다.
  return { top: 72, right: controlsWidth + 24, bottom: bottom + 16, left: deck.right + 16 }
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
