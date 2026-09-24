// 경로선. 발주서 8절 5번(정직성 규칙): route.decodedPoints를 그대로 그린다 — 직접 보간·직선
// 잇기 금지. 좌표는 부르는 쪽(run-search.js 응답)이 준 그대로 받는다.
import { useMemo } from 'react'
import { Layer, Source } from 'react-map-gl/maplibre'

import { readCssVar } from './cssVar'

import type { LatLng } from '@/lib/geo'

export interface MapLayerRouteLineProps {
  /** route.decodedPoints. 화면에서 좌표를 새로 만들거나 줄이지 않는다. */
  points: LatLng[]
  /** 새 턴이 일하는 동안 이전 경로를 계속 보여줄 때 흐리게(발주서 9절). 2단계 통합 — 연결공이 배선. */
  stale?: boolean
}

export function MapLayerRouteLine({ points, stale = false }: MapLayerRouteLineProps) {
  const geojson = useMemo(
    () => ({
      type: 'Feature' as const,
      properties: {},
      geometry: {
        type: 'LineString' as const,
        coordinates: points.map((p) => [p.lng, p.lat]),
      },
    }),
    [points],
  )

  // 지도 레이어는 canvas라 CSS var()를 못 읽는다 — 실행 시점에 값을 읽어 문자열로 넣는다(cssVar.ts).
  const lineColor = readCssVar('--color-system-indigo', 'indigo')
  const lineWidth = readCssVar('--size-route-line-width', '4px')
  const lineWidthPx = parseFloat(lineWidth) || 4

  if (points.length < 2) return null

  return (
    <Source id="route-line" type="geojson" data={geojson}>
      <Layer
        id="route-line-layer"
        type="line"
        layout={{ 'line-cap': 'round', 'line-join': 'round' }}
        paint={{ 'line-color': lineColor, 'line-width': lineWidthPx, 'line-opacity': stale ? 0.4 : 0.9 }}
      />
    </Source>
  )
}
