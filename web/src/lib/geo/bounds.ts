// 지도 범위 계산. app/public/app.js fitMapToContent()의 "무엇을 화면에 넣을지" 로직을
// 지도 라이브러리(Leaflet)에서 떼어내 순수 함수로 옮겼다. 실제 fitBounds 호출은
// map-control 부품(MapControlFitResults, 2차 조립)이 MapLibre GL로 한다.

import type { LatLng } from './distance'

export interface BoundingBox {
  minLat: number
  maxLat: number
  minLng: number
  maxLng: number
}

export function computeBoundingBox(points: LatLng[]): BoundingBox | null {
  if (!points.length) return null
  let minLat = points[0].lat
  let maxLat = points[0].lat
  let minLng = points[0].lng
  let maxLng = points[0].lng
  for (const p of points) {
    if (p.lat < minLat) minLat = p.lat
    if (p.lat > maxLat) maxLat = p.lat
    if (p.lng < minLng) minLng = p.lng
    if (p.lng > maxLng) maxLng = p.lng
  }
  return { minLat, maxLat, minLng, maxLng }
}

export interface FitContentInput {
  /** 좌표가 있는 장소들. */
  places: LatLng[]
  route?: { decodedPoints: LatLng[] } | null
  /** searchParams.location — route 전략일 때는 기준점을 화면에 억지로 넣지 않는다(app.js와 동일). */
  anchor?: LatLng | null
  radius?: number | null
  strategyUsed?: string | null
}

export interface FitContentResult {
  /** fitBounds에 넘길 점들. 반경 원의 위/아래/좌/우 끝점까지 포함해서 원이 잘리지 않게 한다. */
  points: LatLng[]
  /** 기준점 라벨이나 경로 끝점 라벨이 핀 위에 있어서 위쪽 여백을 더 줘야 하는지. */
  needsExtraTopPadding: boolean
}

/** anchor + radius의 상하좌우 끝점을 bounds 계산용 점으로 만든다(원이 화면 밖으로 잘리지 않게). */
function radiusRingPoints(anchor: LatLng, radius: number): LatLng[] {
  const dLng = radius / (111320 * Math.cos((anchor.lat * Math.PI) / 180))
  return [
    { lat: anchor.lat + radius / 111320, lng: anchor.lng },
    { lat: anchor.lat - radius / 111320, lng: anchor.lng },
    { lat: anchor.lat, lng: anchor.lng + dLng },
    { lat: anchor.lat, lng: anchor.lng - dLng },
  ]
}

export function computeFitContentPoints(input: FitContentInput): FitContentResult {
  const points: LatLng[] = [...input.places]
  if (input.route?.decodedPoints) points.push(...input.route.decodedPoints)

  const hasAnchor = Boolean(input.anchor && input.strategyUsed !== 'route')
  if (hasAnchor && input.anchor) {
    points.push(input.anchor)
    if (input.radius) points.push(...radiusRingPoints(input.anchor, input.radius))
  }

  return {
    points,
    needsExtraTopPadding: hasAnchor || Boolean(input.route),
  }
}
