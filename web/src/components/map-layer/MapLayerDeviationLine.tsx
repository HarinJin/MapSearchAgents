// 경로 이탈선. 발주서 3-4절 "경로 이탈 거리: 장소에서 경로선까지 가장 가까운 점",
// 와이어프레임 3절 "결정하면 ... 경로선에서 그 장소까지의 이탈선을 보여준다".
// 가장 가까운 점 계산은 web/src/lib/geo/route.ts(nearestPointOnPolyline)가 이미 하므로
// 여기서는 두 점을 점선으로 잇고 거리 라벨만 그린다 — 직접 보간하지 않는다.
import { useMemo } from 'react'
import { Layer, Marker, Source } from 'react-map-gl/maplibre'

import { formatDistance } from '@/lib/format/distance'

import { readCssVar } from './cssVar'

import type { LatLng } from '@/lib/geo'

export interface MapLayerDeviationLineProps {
  /** 결정한 장소 좌표. */
  from: LatLng
  /** nearestPointOnPolyline()이 찾아준, 경로선 위의 가장 가까운 점. */
  to: LatLng
  /** nearestPointOnPolyline().distanceMeters. */
  distanceMeters?: number | null
}

export function MapLayerDeviationLine({ from, to, distanceMeters }: MapLayerDeviationLineProps) {
  const geojson = useMemo(
    () => ({
      type: 'Feature' as const,
      properties: {},
      geometry: {
        type: 'LineString' as const,
        coordinates: [
          [from.lng, from.lat],
          [to.lng, to.lat],
        ],
      },
    }),
    [from.lat, from.lng, to.lat, to.lng],
  )

  const lineColor = readCssVar('--color-label-secondary', 'gray')
  const distanceLabel = formatDistance(distanceMeters)
  const midpoint = { lat: (from.lat + to.lat) / 2, lng: (from.lng + to.lng) / 2 }

  return (
    <>
      <Source id="deviation-line" type="geojson" data={geojson}>
        <Layer
          id="deviation-line-layer"
          type="line"
          layout={{ 'line-cap': 'round' }}
          paint={{ 'line-color': lineColor, 'line-width': 2, 'line-dasharray': [1, 1.5] }}
        />
      </Source>
      {distanceLabel ? (
        <Marker longitude={midpoint.lng} latitude={midpoint.lat} anchor="center">
          <div className="rounded-[var(--radius-chip)] border border-[var(--color-separator)] bg-[var(--color-background-tertiary)] px-2 py-0.5 text-[var(--type-caption2-size)] font-semibold whitespace-nowrap text-[var(--color-label-secondary)] shadow-[var(--shadow-elevation1)]">
            🛣️ 경로에서 {distanceLabel}
          </div>
        </Marker>
      ) : null}
    </>
  )
}
