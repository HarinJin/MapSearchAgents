// 기준점(searchParams.location) 핀. 발주서 5절 map-layer, 3-4절 "기준점 마커".
import { MapPin } from 'lucide-react'
import { Marker } from 'react-map-gl/maplibre'

export interface MapLayerAnchorPinProps {
  lat: number
  lng: number
  /** searchParams.location.name — 없으면 라벨 없이 핀만. */
  label?: string | null
}

export function MapLayerAnchorPin({ lat, lng, label }: MapLayerAnchorPinProps) {
  return (
    <Marker longitude={lng} latitude={lat} anchor="bottom">
      <div className="flex flex-col items-center gap-1" role="img" aria-label={label ? `기준점: ${label}` : '기준점'}>
        {label ? (
          <div className="rounded-[var(--radius-chip)] border border-[var(--color-separator)] bg-[var(--color-background-tertiary)] px-2 py-0.5 text-[var(--type-caption2-size)] font-semibold whitespace-nowrap text-[var(--color-label-primary)] shadow-[var(--shadow-elevation1)]">
            {label}
          </div>
        ) : null}
        <div
          className="grid place-items-center rounded-full border-2 border-[var(--color-background-tertiary)] bg-[var(--color-system-blue)] text-white shadow-[var(--shadow-elevation2)]"
          style={{ width: 'var(--size-marker-size)', height: 'var(--size-marker-size)' }}
        >
          <MapPin className="h-3.5 w-3.5" strokeWidth={2.5} fill="white" />
        </div>
      </div>
    </Marker>
  )
}
