// 거리 표기. 검색 방식마다 다른 필드를 lib/format/distance.ts로 그대로 포맷한다(발주서 3-3).
// 새 계산은 만들지 않는다 — formatPlaceDistance/formatRouteInfoParts만 쓴다.

import { formatPlaceDistance, formatRouteInfoParts, type DistanceDisplayInput, type RouteInfoInput } from '@/lib/format'
import { textRoleStyle } from './textRole'
import { cn } from '@/lib/utils'

export interface PlaceDistanceProps {
  place: DistanceDisplayInput
  distanceMethod?: 'straight-line' | null
  routeInfo?: RouteInfoInput
  className?: string
}

export function PlaceDistance({ place, distanceMethod, routeInfo, className }: PlaceDistanceProps) {
  const distance = formatPlaceDistance(place, distanceMethod)
  const routeParts = routeInfo ? formatRouteInfoParts(routeInfo) : []
  if (!distance && routeParts.length === 0) return null

  return (
    <span
      className={cn('inline-flex items-center gap-1', className)}
      style={{ ...textRoleStyle('annotation'), color: 'var(--color-label-secondary)' }}
    >
      {distance ? <span>📍 {distance.text}</span> : null}
      {routeParts.map((part) => (
        <span key={part}>· {part}</span>
      ))}
    </span>
  )
}
