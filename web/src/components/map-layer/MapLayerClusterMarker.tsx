// 20m 이내 묶음 마커. 발주서 3-4절 "20m 이내 겹치면 묶음", 와이어프레임 3절 "묶음 마커를
// 누르면 지도가 확대되고 카드가 부채꼴로 펼쳐진다". 확대·부채꼴 자체는 지도 이동(MapStage
// focus)과 카드 뭉치(results 역할군) 몫이라 이 부품은 누르면 onOpen만 알린다.
import { Marker } from 'react-map-gl/maplibre'

export interface MapLayerClusterMarkerProps {
  lat: number
  lng: number
  /** 묶여 있는 장소 수(2 이상). */
  count: number
  onOpen?: () => void
}

export function MapLayerClusterMarker({ lat, lng, count, onOpen }: MapLayerClusterMarkerProps) {
  return (
    <Marker longitude={lng} latitude={lat} anchor="center" onClick={onOpen}>
      <button
        type="button"
        className="relative grid place-items-center"
        style={{ width: 'var(--size-marker-cluster-size)', height: 'var(--size-marker-cluster-size)' }}
        aria-label={`같은 자리에 ${count}곳 · 눌러서 펼치기`}
      >
        {/* 겹친 동전처럼 뒤로 두 장 더 있는 느낌 — 실제 값이 아니라 장식이라 Tailwind 스케일만 쓴다. */}
        <span
          aria-hidden
          className="absolute inset-0 translate-x-1.5 translate-y-1.5 rounded-full border border-[var(--color-separator)] bg-[var(--color-background-tertiary)] opacity-60"
        />
        <span
          aria-hidden
          className="absolute inset-0 translate-x-0.5 translate-y-0.5 rounded-full border border-[var(--color-separator)] bg-[var(--color-background-tertiary)] opacity-80"
        />
        <span className="relative grid h-full w-full place-items-center rounded-full border-2 border-[var(--color-label-primary)] bg-[var(--color-background-tertiary)] text-xs font-bold text-[var(--color-label-primary)] shadow-[var(--shadow-elevation2)]">
          {count}
        </span>
      </button>
    </Marker>
  )
}
