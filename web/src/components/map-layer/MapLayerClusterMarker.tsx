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
        {/* 검증 지적(2026-09-25) 7번 — 번호만 있는 원(장소 마커, MapLayerPlaceMarker)과 모양이
            같아 "N번 장소"로 잘못 읽혔다. 장소 마커는 항상 동그라미 하나뿐이니, 묶음은 아예
            다른 모양(가로로 긴 알약 + "N곳" 글자)과 다른 채움(검정/흰색 반전, 카테고리색 없음)으로
            바꿔 한눈에 "묶음"임을 알 수 있게 한다. 뒤에 살짝 보이는 알약 한 장으로 "여러 개
            겹쳐 있다"는 느낌만 남긴다. */}
        <span className="relative inline-grid place-items-center" style={{ opacity: stale ? 0.45 : undefined }}>
          <span
            aria-hidden
            className="absolute inset-0 translate-x-1 translate-y-1 rounded-full border-2 opacity-70"
            style={{ borderColor: 'var(--color-label-primary)', backgroundColor: 'var(--color-background-tertiary)' }}
          />
          <span
            className="relative whitespace-nowrap rounded-full border-2 px-2.5 py-1 text-caption1 font-bold shadow-[var(--shadow-elevation2)]"
            style={{ borderColor: 'var(--color-label-primary)', backgroundColor: 'var(--color-label-primary)', color: 'var(--color-background-tertiary)' }}
          >
            {count}곳
          </span>
        </span>
      </button>
    </Marker>
  )
}
