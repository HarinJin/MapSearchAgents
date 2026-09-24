// 검색 반경 원. 발주서 3-4절 "검색 반경 원(radius일 때)". 원 폴리곤 계산은 이 부품 안의
// 순수 함수로 한다(발주서 5절 지시). 등장방형 근사(app/public/app.js의 다른 반경 계산과 같은
// 방식, web/src/lib/geo/bounds.ts의 radiusRingPoints와 같은 투영을 원 전체로 확장한 것).
import { useMemo } from 'react'
import { Layer, Source } from 'react-map-gl/maplibre'

import { readCssVar } from './cssVar'

import type { LatLng } from '@/lib/geo'

export interface MapLayerRadiusRingProps {
  center: LatLng
  radiusMeters: number
  /** 원 둘레를 몇 각형으로 근사할지. 기본 64각형이면 육안으로 원처럼 보인다. */
  segments?: number
  /** 새 턴이 일하는 동안 이전 반경 원을 계속 보여줄 때 흐리게(발주서 9절). 2단계 통합 — 연결공이 배선. */
  stale?: boolean
}

/** 중심점 기준 반경(m)의 원을 위경도 다각형 좌표로 근사한다. */
export function computeCirclePolygon(center: LatLng, radiusMeters: number, segments = 64): [number, number][] {
  const mPerDegLat = 111320
  const mPerDegLng = 111320 * Math.cos((center.lat * Math.PI) / 180)
  const coords: [number, number][] = []
  for (let i = 0; i <= segments; i++) {
    const angle = (2 * Math.PI * i) / segments
    const dLat = (radiusMeters * Math.cos(angle)) / mPerDegLat
    const dLng = (radiusMeters * Math.sin(angle)) / mPerDegLng
    coords.push([center.lng + dLng, center.lat + dLat])
  }
  return coords
}

export function MapLayerRadiusRing({ center, radiusMeters, segments = 64, stale = false }: MapLayerRadiusRingProps) {
  const geojson = useMemo(
    () => ({
      type: 'Feature' as const,
      properties: {},
      geometry: {
        type: 'Polygon' as const,
        coordinates: [computeCirclePolygon(center, radiusMeters, segments)],
      },
    }),
    [center.lat, center.lng, radiusMeters, segments],
  )

  const ringColor = readCssVar('--color-system-blue', 'royalblue')
  const ringWidth = parseFloat(readCssVar('--size-radius-ring-width', '2px')) || 2

  if (!radiusMeters || radiusMeters <= 0) return null

  return (
    <Source id="radius-ring" type="geojson" data={geojson}>
      <Layer id="radius-ring-fill" type="fill" paint={{ 'fill-color': ringColor, 'fill-opacity': stale ? 0.04 : 0.08 }} />
      <Layer id="radius-ring-line" type="line" paint={{ 'line-color': ringColor, 'line-width': ringWidth, 'line-opacity': stale ? 0.25 : 0.5 }} />
    </Source>
  )
}
