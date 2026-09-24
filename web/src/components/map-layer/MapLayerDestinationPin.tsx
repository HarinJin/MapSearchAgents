// 도착지 핀(searchParams.destination / route.destination). 발주서 5절 map-layer, 3-4절 "도착지 마커".
import { Flag } from 'lucide-react'
import { Marker } from 'react-map-gl/maplibre'

export interface MapLayerDestinationPinProps {
  lat: number
  lng: number
  label?: string | null
}

export function MapLayerDestinationPin({ lat, lng, label }: MapLayerDestinationPinProps) {
  return (
    <Marker longitude={lng} latitude={lat} anchor="bottom">
      <div className="flex flex-col items-center gap-1" role="img" aria-label={label ? `도착지: ${label}` : '도착지'}>
        {label ? (
          <div className="rounded-[var(--radius-chip)] border border-[var(--color-separator)] bg-[var(--color-background-tertiary)] px-2 py-0.5 text-[var(--type-caption2-size)] font-semibold whitespace-nowrap text-[var(--color-label-primary)] shadow-[var(--shadow-elevation1)]">
            {label}
          </div>
        ) : null}
        <div
          className="grid place-items-center rounded-full border-2 border-[var(--color-background-tertiary)] bg-[var(--color-system-indigo)] text-white shadow-[var(--shadow-elevation2)]"
          style={{ width: 'var(--size-marker-size)', height: 'var(--size-marker-size)' }}
        >
          <Flag className="h-3.5 w-3.5" strokeWidth={2.5} fill="white" />
        </div>
      </div>
    </Marker>
  )
}
