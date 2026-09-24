// 거리 표기. app/public/app.js formatDistance()/renderMiniCardHtml()의 거리 줄을
// 그대로 옮겼다(발주서 6절 "거리 표기").

export function formatDistance(meters: number | null | undefined): string | null {
  if (meters == null) return null
  return meters >= 1000 ? `${(meters / 1000).toFixed(1)}km` : `${Math.round(meters)}m`
}

export function formatTravelDuration(seconds: number | null | undefined): string | null {
  if (seconds == null) return null
  return `${Math.round(seconds / 60)}분`
}

export interface DistanceDisplayInput {
  distance?: number | null
  travelDistance?: number | null
  travelDuration?: number | null
  travelMode?: 'walking' | 'driving' | null
}

export type DistanceDisplayKind = 'travel' | 'straight-line' | 'radius'

export interface DistanceDisplay {
  text: string
  kind: DistanceDisplayKind
}

/**
 * 카드 한 줄 거리 표기. 실거리(travelDistance)가 있으면 그것을 우선한다(point_travel
 * 전략). meta.distanceMethod가 "straight-line"이면(국내 거리 제한 검색은 실제 길찾기가
 * 없어 직선으로 거른다, README 4-2) "직선 400m"처럼 실제 걷는 거리와 구분해서 보여준다.
 */
export function formatPlaceDistance(
  place: DistanceDisplayInput,
  distanceMethod?: 'straight-line' | null,
): DistanceDisplay | null {
  if (place.travelDistance != null) {
    const formatted = formatDistance(place.travelDistance)
    if (!formatted) return null
    const durationText = formatTravelDuration(place.travelDuration)
    const modeLabel = place.travelMode === 'walking' ? '도보' : place.travelMode === 'driving' ? '차량' : '실거리'
    const text = durationText ? `${modeLabel} ${formatted} (${durationText})` : `${modeLabel} ${formatted}`
    return { text, kind: 'travel' }
  }
  if (place.distance != null) {
    const formatted = formatDistance(place.distance)
    if (!formatted) return null
    if (distanceMethod === 'straight-line') {
      return { text: `직선 ${formatted}`, kind: 'straight-line' }
    }
    return { text: formatted, kind: 'radius' }
  }
  return null
}

export interface RouteInfoInput {
  _deviationM?: number | null
  distanceFromStart?: number | null
}

/** 경로 검색 카드의 "🛣️ 경로에서 Nm · 출발지로부터 Nm 지점" 줄. */
export function formatRouteInfoParts(place: RouteInfoInput): string[] {
  const parts: string[] = []
  if (place._deviationM != null) parts.push(`🛣️ 경로에서 ${formatDistance(place._deviationM)}`)
  if (place.distanceFromStart != null) parts.push(`출발지로부터 ${formatDistance(place.distanceFromStart)} 지점`)
  return parts
}
