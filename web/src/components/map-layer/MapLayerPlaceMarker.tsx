// 장소 결과 마커. 발주서 3-4절 "결과 마커: 번호, 카테고리 색, 20m 이내 겹치면 묶음",
// docs/wireframe-2026-09-24.md 3절 "카드 ↔ 지도 짝" 상태(기본·맨 위·넘김·찜·결정).
// 좌표는 항상 부르는 쪽이 준다 — 20m 묶음일 때 벌어진 좌표는 web/src/lib/geo/cluster.ts
// computeMarkerPositions()가 계산하므로 이 부품은 결과만 그린다.
//
// 2026-09-25 검수 반려 반영: 누름 영역은 44px(HIG 최소 터치)로 넓히되 보이는 원 크기는
// 그대로 두려고 바깥(투명, 44px 이상 히트박스)과 안쪽(보이는 원)을 분리했다. 맨 위 카드
// 마커는 다른 마커 위로 오도록 Marker 자체에 z-index를 준다.
import { Heart } from 'lucide-react'
import { Marker } from 'react-map-gl/maplibre'

import { cn } from '@/lib/utils'

import type { Place } from '@/lib/api/types'

export type PlaceMarkerState = 'default' | 'top' | 'passed' | 'liked' | 'chosen'

export interface MapLayerPlaceMarkerProps {
  place: Pick<Place, 'id' | 'categoryCode' | 'displayName'>
  lat: number
  lng: number
  /** 목록 순번(1부터). 없으면 숫자 없이 점만. */
  number?: number | null
  state: PlaceMarkerState
  /** 새 턴이 일하는 동안 이전 결과를 계속 보여줄 때 흐리게(발주서 9절 "이전 결과 흐리게").
   * 2단계 통합 — 연결공이 배선. */
  stale?: boolean
  onSelect?: (placeId: string) => void
}

const CATEGORY_COLOR_VAR: Record<string, string> = {
  FD6: 'var(--color-category-restaurant)',
  CE7: 'var(--color-category-cafe)',
  AT4: 'var(--color-category-attraction)',
  CT1: 'var(--color-category-culture)',
  AD5: 'var(--color-category-lodging)',
}

function categoryColorVar(categoryCode: string | null | undefined): string {
  return (categoryCode && CATEGORY_COLOR_VAR[categoryCode]) || 'var(--color-category-default)'
}

export function MapLayerPlaceMarker({ place, lat, lng, number, state, stale = false, onSelect }: MapLayerPlaceMarkerProps) {
  const isTop = state === 'top'
  const isChosen = state === 'chosen'
  const isPassed = state === 'passed'
  const isLiked = state === 'liked'
  const emphasized = isTop || isChosen
  const opacity = stale ? 0.45 : isPassed ? 0.35 : undefined

  const sizeVar = isChosen
    ? 'calc(var(--size-marker-size) * 1.6)'
    : isTop
      ? 'calc(var(--size-marker-size) * 1.35)'
      : 'var(--size-marker-size)'

  return (
    // 맨 위 카드 마커는 다른 마커 위로(검수 지시 6번). react-map-gl Marker의 style은 그 마커
    // 자신을 감싸는 컨테이너에 그대로 적용된다.
    <Marker longitude={lng} latitude={lat} anchor="center" style={isTop || isChosen ? { zIndex: 900 } : undefined}>
      <button
        type="button"
        onClick={() => onSelect?.(place.id)}
        // 뿌리(누름 영역)는 항상 최소 44px — 보이는 원은 안쪽 span이 따로 맡는다(검수 지시 6번).
        className="pointer-events-auto grid place-items-center"
        style={{ minWidth: 'var(--size-hit-min)', minHeight: 'var(--size-hit-min)' }}
        aria-label={`${place.displayName}${isChosen ? ' (결정한 곳)' : isLiked ? ' (찜)' : ''}`}
        aria-pressed={isTop}
      >
        <span
          className={cn(
            'relative grid place-items-center rounded-full border-2 text-[var(--type-caption2-size)] font-bold transition-transform duration-200',
            'shadow-[var(--shadow-elevation2)]',
          )}
          style={{
            width: sizeVar,
            height: sizeVar,
            background: emphasized ? categoryColorVar(place.categoryCode) : 'var(--color-background-tertiary)',
            borderColor: categoryColorVar(place.categoryCode),
            color: emphasized ? 'white' : 'var(--color-label-primary)',
            boxShadow: isChosen ? '0 0 0 0.375rem var(--color-fill-secondary)' : undefined,
            opacity,
          }}
        >
          {number ?? ''}
          {isLiked ? (
            <span
              className="absolute -top-2 -right-1.5 grid h-3.5 w-3.5 place-items-center rounded-full bg-[var(--color-background-tertiary)] text-[var(--color-system-pink)] shadow-[var(--shadow-elevation1)]"
              aria-hidden
            >
              <Heart className="h-2.5 w-2.5" fill="currentColor" strokeWidth={0} />
            </span>
          ) : null}
        </span>
      </button>
    </Marker>
  )
}
