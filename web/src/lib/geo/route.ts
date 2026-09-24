// 점-경로선 최단거리("경로 이탈 거리"). app/public/app.js closestPointOnSegment()/
// nearestPointOnPolyline()/attachRouteDeviation()을 그대로 옮겼다.
// 세그먼트는 평면(등장방형 투영)으로 단순화해 계산하고, 최종 거리는 haversineMeters로
// 다시 재서 값 자체는 구면 거리로 정확하게 유지한다.

import { haversineMeters } from './distance'

import type { LatLng } from './distance'

function projectToMeters(point: LatLng, refLat: number): { x: number; y: number } {
  const mPerDegLat = 111320
  const mPerDegLng = 111320 * Math.cos((refLat * Math.PI) / 180)
  return { x: point.lng * mPerDegLng, y: point.lat * mPerDegLat }
}

function unprojectFromMeters(xy: { x: number; y: number }, refLat: number): LatLng {
  const mPerDegLat = 111320
  const mPerDegLng = 111320 * Math.cos((refLat * Math.PI) / 180)
  return { lat: xy.y / mPerDegLat, lng: xy.x / mPerDegLng }
}

export function closestPointOnSegment(p: LatLng, a: LatLng, b: LatLng): LatLng {
  const refLat = (a.lat + b.lat) / 2
  const P = projectToMeters(p, refLat)
  const A = projectToMeters(a, refLat)
  const B = projectToMeters(b, refLat)
  const abx = B.x - A.x
  const aby = B.y - A.y
  const lenSq = abx * abx + aby * aby
  let t = lenSq > 0 ? ((P.x - A.x) * abx + (P.y - A.y) * aby) / lenSq : 0
  t = Math.max(0, Math.min(1, t))
  return unprojectFromMeters({ x: A.x + t * abx, y: A.y + t * aby }, refLat)
}

export interface NearestPointResult extends LatLng {
  distanceMeters: number
}

/** 점에서 폴리라인까지 최단 거리(m)와 그 위의 가장 가까운 점. */
export function nearestPointOnPolyline(point: LatLng, decodedPoints: LatLng[]): NearestPointResult | null {
  if (!decodedPoints || decodedPoints.length < 2) return null
  let best: NearestPointResult | null = null
  for (let i = 0; i < decodedPoints.length - 1; i++) {
    const closest = closestPointOnSegment(point, decodedPoints[i], decodedPoints[i + 1])
    const distanceMeters = haversineMeters(point, closest)
    if (!best || distanceMeters < best.distanceMeters) best = { ...closest, distanceMeters }
  }
  return best
}

export interface DeviationSubject extends LatLng {
  id: string
}

interface NullableLatLng {
  lat?: number | null
  lng?: number | null
}

/**
 * places 배열에 `_deviationM`(경로선까지 직선거리, 클라이언트 전용)을 붙인다.
 * Place.lat/lng는 좌표를 모를 때 null(옵셔널 undefined가 아님)이라, 제약을 Partial<LatLng>이
 * 아니라 이 타입으로 둔다(안 그러면 Place[]를 넘길 때 T 추론이 깨진다).
 */
export function attachRouteDeviation<T extends NullableLatLng>(
  places: T[],
  decodedPoints: LatLng[] | undefined | null,
): (T & { _deviationM?: number })[] {
  if (!decodedPoints || decodedPoints.length < 2) return places
  return places.map((p) => {
    if (p.lat == null || p.lng == null) return p
    const nearest = nearestPointOnPolyline({ lat: p.lat, lng: p.lng }, decodedPoints)
    return nearest ? { ...p, _deviationM: nearest.distanceMeters } : p
  })
}
