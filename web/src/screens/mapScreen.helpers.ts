// MapScreen 전용 순수 함수·훅. 부품(components/*)은 손대지 않고, 화면 조립에서만 쓰는
// "여러 store/타입을 엮는" 계산을 여기 모은다(발주서 5절 "부품은 props로만 데이터를 받는다"
// 원칙을 지키면서, 그 props를 누가 계산하느냐의 문제 — 여기서는 화면(MapScreen)이 한다).

import { useEffect, useState } from 'react'

import { CAST, CODE_ONLY_STAGES, STAGE_DEFAULT_MESSAGE } from '@/lib/cast'
import { nearestPointOnPolyline } from '@/lib/geo'

import type { RouteSummaryDeviation } from '@/components/route/RouteSummary'
import type { Answer, EchoChip, EvidenceItem, Place, PlanCondition, RouteData, StageName } from '@/lib/api/types'
import type { StageInfo } from '@/lib/store/turnStore'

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

/** 경과 시간(초). startedAtMs가 null이면 0 — GuideProgress의 "N초 경과"에 쓴다. */
export function useElapsedSeconds(startedAtMs: number | null): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!startedAtMs) return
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
