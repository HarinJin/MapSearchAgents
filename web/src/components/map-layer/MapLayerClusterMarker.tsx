// 20m 이내 묶음 마커. 발주서 3-4절 "20m 이내 겹치면 묶음", 와이어프레임 3절 "묶음 마커를
// 누르면 지도가 확대되고 카드가 부채꼴로 펼쳐진다". 확대·부채꼴 자체는 지도 이동(MapStage
// focus)과 카드 뭉치(results 역할군) 몫이라 이 부품은 누르면 onOpen만 알린다.
//
// 한 묶음 = 이 부품 한 개(대표 좌표 + count). 여러 장소를 겹쳐 여러 번 그리지 않는다 — 호출부
// (연결공)가 web/src/lib/geo/cluster.ts computeMarkerPositions()의 묶음마다 이 부품을 정확히
// 하나씩만 그려야 한다(검수 지시 6번).
//
// 2026-09-25 검수 반려 반영: 누름 영역 44px, 보이는 크기는 그대로.
import { Marker } from 'react-map-gl/maplibre'

export interface MapLayerClusterMarkerProps {
  lat: number
  lng: number
  /** 묶여 있는 장소 수(2 이상). */
  count: number
  /** 새 턴이 일하는 동안 이전 결과를 계속 보여줄 때 흐리게(발주서 9절). 2단계 통합 — 연결공이 배선. */
  stale?: boolean
  onOpen?: () => void
}

export function MapLayerClusterMarker({ lat, lng, count, stale = false, onOpen }: MapLayerClusterMarkerProps) {
  return (
    <Marker longitude={lng} latitude={lat} anchor="center">
      <button
        type="button"
        onClick={onOpen}
        className="pointer-events-auto grid place-items-center"
        style={{ minWidth: 'var(--size-hit-min)', minHeight: 'var(--size-hit-min)' }}
        aria-label={`같은 자리에 ${count}곳 · 눌러서 펼치기`}
      >
        <span
          className="relative grid place-items-center"
          style={{ width: 'var(--size-marker-cluster-size)', height: 'var(--size-marker-cluster-size)', opacity: stale ? 0.45 : undefined }}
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
        </span>
      </button>
    </Marker>
  )
}
