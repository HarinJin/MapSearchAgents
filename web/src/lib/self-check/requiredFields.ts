// 필수 필드 점검 (docs/frontend-brief/README.md 7절 표 1행). 그리기 전에 확인한다.
// 빠진 장소는 지도가 아니라 목록에만 표시하고, 기준점이 없으면 첫 장소로 대신한다.
// 백엔드도 응답 전에 같은 걸 검증해 places.response.meta.validation으로 알려준다(4-2절) —
// 이 점검은 그 검증을 신뢰하지 않고 화면이 그리기 직전에 스스로 한 번 더 하는 것이다.

import type { Place, SearchParamsLocation } from '../api/types'

export type RequiredPlaceField = 'id' | 'lat' | 'lng' | 'placeUrl'

export interface PlaceFieldCheck {
  placeId: string
  missing: RequiredPlaceField[]
  /** 좌표(lat/lng)가 없으면 지도에 그릴 수 없어 목록에만 표시한다. */
  listOnly: boolean
}

function isMissing(value: unknown): boolean {
  return value == null || value === ''
}

export function checkRequiredPlaceFields(places: Place[]): PlaceFieldCheck[] {
  return places.map((p) => {
    const missing: RequiredPlaceField[] = []
    if (isMissing(p.id)) missing.push('id')
    if (isMissing(p.lat)) missing.push('lat')
    if (isMissing(p.lng)) missing.push('lng')
    if (isMissing(p.placeUrl)) missing.push('placeUrl')
    return {
      placeId: p.id ?? '(no-id)',
      missing,
      listOnly: missing.includes('lat') || missing.includes('lng'),
    }
  })
}

export interface AnchorFallback {
  lat: number
  lng: number
  name: string | null
}

/** searchParams.location이 없으면 첫 번째 장소를 기준점으로 대신 쓴다. */
export function resolveAnchorWithFallback(
  location: SearchParamsLocation | null | undefined,
  places: Place[],
): AnchorFallback | null {
  if (location && location.lat != null && location.lng != null) {
    return { lat: location.lat, lng: location.lng, name: location.name }
  }
  const first = places.find((p) => p.lat != null && p.lng != null)
  if (!first || first.lat == null || first.lng == null) return null
  return { lat: first.lat, lng: first.lng, name: first.displayName }
}
