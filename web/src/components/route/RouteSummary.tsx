// 경로 요약. 발주서 5절 route 역할군: "경로 정보·이탈 거리". 목록창 머리줄에 들어간다
// (docs/frontend-build-spec.md 4절 ResultsListPanel 머리줄).
//
// 정직성 메모: 백엔드 RouteData(docs/pipeline-schema.md 2절)는 origin/destination/polyline/
// decodedPoints만 주고 총 이동 시간은 주지 않는다(도보/차량 소요 시간 API를 안 거친다).
// 없는 시간을 지어내지 않는다(발주서 8절 1번) — 대신 route.decodedPoints를 그대로 따라 잰
// "경로 길이(약)"만 보여준다. 이탈 거리는 결정한 장소가 있을 때만 표시한다.
import { Flag, MapPin, Route as RouteIcon, Signpost } from 'lucide-react'

import { formatDistance } from '@/lib/format/distance'
import { haversineMeters } from '@/lib/geo'
import { cn } from '@/lib/utils'

import type { RouteData } from '@/lib/api/types'

export interface RouteSummaryDeviation {
  placeName: string
  distanceMeters: number
}

export interface RouteSummaryProps {
  route: RouteData
  /** 결정한 장소가 있을 때만 채워진다(찜 목록에서 "여기로 결정" 이후). */
  deviation?: RouteSummaryDeviation | null
  className?: string
}

/** decodedPoints를 그대로 따라 잰 길이(m). 백엔드가 총거리를 안 줘서 화면이 직접 잰다 —
 * 좌표 자체를 바꾸거나 새로 만들지는 않는다(발주서 8절 5번과 별개로, 표시용 합산일 뿐). */
function measureRouteLengthMeters(points: RouteData['decodedPoints']): number {
  let total = 0
  for (let i = 0; i < points.length - 1; i++) total += haversineMeters(points[i], points[i + 1])
  return total
}

export function RouteSummary({ route, deviation, className }: RouteSummaryProps) {
  const lengthMeters = route.decodedPoints.length >= 2 ? measureRouteLengthMeters(route.decodedPoints) : null
  const lengthLabel = formatDistance(lengthMeters)

  return (
    <div className={cn('flex flex-wrap items-center gap-2 text-[var(--type-footnote-size)] text-[var(--color-label-secondary)]', className)}>
      <span className="flex min-w-0 items-center gap-1 font-medium text-[var(--color-label-primary)]">
        <MapPin className="h-3.5 w-3.5 shrink-0" />
        <span className="truncate">{route.origin.name ?? '출발지'}</span>
        <RouteIcon className="h-3 w-3 shrink-0" />
        <Flag className="h-3.5 w-3.5 shrink-0" />
        <span className="truncate">{route.destination.name ?? '도착지'}</span>
      </span>
      {lengthLabel ? <span>경로 길이(약) {lengthLabel}</span> : null}
      {deviation ? (
        <span className="flex items-center gap-1 text-[var(--color-system-orange)]">
          <Signpost className="h-3.5 w-3.5 shrink-0" />
          {deviation.placeName}까지 경로에서 {formatDistance(deviation.distanceMeters)}
        </span>
      ) : null}
    </div>
  )
}
