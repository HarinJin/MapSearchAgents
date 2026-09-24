// 두 점 사이 거리(구면 거리). app/public/app.js haversineMeters()를 그대로 옮겼다.

export interface LatLng {
  lat: number
  lng: number
}

const EARTH_RADIUS_M = 6371000

export function haversineMeters(a: LatLng, b: LatLng): number {
  const toRad = (d: number) => (d * Math.PI) / 180
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(s))
}

/** anchor 북쪽으로 distanceMeters만큼 떨어진 점 — 반경 원 가장자리 라벨 위치용. */
export function northPoint(lat: number, lng: number, distanceMeters: number): LatLng {
  return { lat: lat + distanceMeters / 111320, lng }
}
