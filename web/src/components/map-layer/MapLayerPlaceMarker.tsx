// 장소 결과 마커. 발주서 3-4절 "결과 마커: 번호, 카테고리 색, 20m 이내 겹치면 묶음",
// docs/wireframe-2026-09-24.md 3절 "카드 ↔ 지도 짝" 상태(기본·맨 위·넘김·찜·결정).
// 좌표는 항상 부르는 쪽이 준다 — 20m 묶음일 때 벌어진 좌표는 web/src/lib/geo/cluster.ts
// computeMarkerPositions()가 계산하므로 이 부품은 결과만 그린다.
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

export function MapLayerPlaceMarker({ place, lat, lng, number, state, onSelect }: MapLayerPlaceMarkerProps) {
  const isTop = state === 'top'
  const isChosen = state === 'chosen'
  const isPassed = state === 'passed'
  const isLiked = state === 'liked'
  const emphasized = isTop || isChosen

  const sizeVar = isChosen
    ? 'calc(var(--size-marker-size) * 1.6)'
    : isTop
      ? 'calc(var(--size-marker-size) * 1.35)'
      : 'var(--size-marker-size)'

  return (
    <Marker longitude={lng} latitude={lat} anchor="center" onClick={() => onSelect?.(place.id)}>
      <button
        type="button"
        className={cn(
          'relative grid place-items-center rounded-full border-2 text-[var(--type-caption2-size)] font-bold transition-transform duration-200',
          'shadow-[var(--shadow-elevation2)]',
          isPassed && 'opacity-35',
        )}
        style={{
          width: sizeVar,
          height: sizeVar,
          background: emphasized ? categoryColorVar(place.categoryCode) : 'var(--color-background-tertiary)',
          borderColor: emphasized ? categoryColorVar(place.categoryCode) : categoryColorVar(place.categoryCode),
          color: emphasized ? 'white' : 'var(--color-label-primary)',
          boxShadow: isChosen ? '0 0 0 0.375rem var(--color-fill-secondary)' : undefined,
        }}
        aria-label={`${place.displayName}${isChosen ? ' (결정한 곳)' : isLiked ? ' (찜)' : ''}`}
        aria-pressed={isTop}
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
      </button>
    </Marker>
  )
}
