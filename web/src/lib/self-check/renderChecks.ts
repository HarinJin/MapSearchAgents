// 그린 뒤 점검: 개수 · 경로선 · 가이드 (README 7절 2~4행).
// MapScreen(2차 조립)이 렌더 직후 실제 DOM/지도 상태를 세어 이 함수들에 넘긴다.

import type { Place } from '../api/types'

export interface CountCheckResult {
  expectedCards: number
  actualCards: number
  expectedMarkers: number
  actualMarkers: number
  ok: boolean
}

/** 카드 수 = places.length, 마커 수 = 좌표 있는 장소 수. */
export function checkResultCounts(places: Place[], renderedCardCount: number, renderedMarkerCount: number): CountCheckResult {
  const expectedCards = places.length
  const expectedMarkers = places.filter((p) => p.lat != null && p.lng != null).length
  return {
    expectedCards,
    actualCards: renderedCardCount,
    expectedMarkers,
    actualMarkers: renderedMarkerCount,
    ok: expectedCards === renderedCardCount && expectedMarkers === renderedMarkerCount,
  }
}

export interface RouteCheckResult {
  hasRoute: boolean
  rendered: boolean
  ok: boolean
}

/** route가 있으면 경로선이 실제로 그려졌는지. 실패해도 경로 없이 결과는 보여준다. */
export function checkRouteRendered(hasRoute: boolean, routeLineRendered: boolean): RouteCheckResult {
  return { hasRoute, rendered: routeLineRendered, ok: !hasRoute || routeLineRendered }
}

export interface GuideCheckResult {
  hasGuide: boolean
  opened: boolean
  ok: boolean
}

/** guide가 있으면 가이드 화면이 열리는지. */
export function checkGuideOpened(hasGuide: boolean, guideViewOpened: boolean): GuideCheckResult {
  return { hasGuide, opened: guideViewOpened, ok: !hasGuide || guideViewOpened }
}
