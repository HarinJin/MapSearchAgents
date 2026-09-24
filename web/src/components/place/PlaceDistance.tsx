// 거리 표기. 검색 방식마다 다른 필드를 lib/format/distance.ts로 그대로 포맷한다(발주서 3-3).
// 새 계산은 만들지 않는다 — formatPlaceDistance/formatRouteInfoParts만 쓴다. 감독 수정 발주 2번:
// 한 줄(flex-nowrap)로 말줄임하고, compact(좁은 카드)에서는 "출발지로부터 N 지점"을 뺀다.
// 감독 수정 발주 9번: 이모지 대신 lucide 아이콘(lib/format이 문자열에 넣은 🛣️는 내가 못 고치는
// 공용 코드라 여기서 접두사만 지우고 아이콘으로 바꿔 그린다).

import { MapPin, Route } from 'lucide-react'
import { formatPlaceDistance, formatRouteInfoParts, type DistanceDisplayInput, type RouteInfoInput } from '@/lib/format'
import { cn } from '@/lib/utils'

export interface PlaceDistanceProps {
  place: DistanceDisplayInput
  distanceMethod?: 'straight-line' | null
  routeInfo?: RouteInfoInput
  /** 좁은 카드(size sm)에서 "출발지로부터 N 지점"을 빼고 핵심 두 가지만 보여준다. */
  compact?: boolean
  className?: string
}

export function PlaceDistance({ place, distanceMethod, routeInfo, compact, className }: PlaceDistanceProps) {
  const distance = formatPlaceDistance(place, distanceMethod)
  const routeParts = (routeInfo ? formatRouteInfoParts(routeInfo) : []).filter((part) => !(compact && part.includes('지점')))
  if (!distance && routeParts.length === 0) return null

  return (
    <span className={cn('flex min-w-0 items-center gap-1 overflow-hidden text-ellipsis whitespace-nowrap text-footnote text-label-secondary', className)}>
      {distance ? (
        <span className="inline-flex shrink-0 items-center gap-0.5">
          <MapPin className="size-3 shrink-0" aria-hidden="true" />
          {distance.text}
        </span>
      ) : null}
      {routeParts.map((part) => (
        <span key={part} className="inline-flex items-center gap-0.5">
          <span aria-hidden="true">·</span>
          <Route className="size-3 shrink-0" aria-hidden="true" />
          {part.replace(/^🛣️\s*/, '')}
        </span>
      ))}
    </span>
  )
}
