// 결과 전체 보기(지도를 결과 좌표에 맞춤). 발주서 5절 map-control.
import { Maximize } from 'lucide-react'
import maplibregl from 'maplibre-gl'

import { useMapInstance } from '@/components/map-layer/MapContext'
import { cn } from '@/lib/utils'

import type { LatLng } from '@/lib/geo'

export interface MapControlFitResultsProps {
  /** web/src/lib/geo/bounds.ts computeFitContentPoints()가 만든 점들을 그대로 받는다. */
  points: LatLng[]
  padding?: { top?: number; right?: number; bottom?: number; left?: number }
  disabled?: boolean
  className?: string
}

export function MapControlFitResults({ points, padding, disabled = false, className }: MapControlFitResultsProps) {
  const map = useMapInstance()
  const canFit = Boolean(map) && !disabled && points.length > 0

  return (
    <button
      type="button"
      onClick={() => {
        if (!map || points.length === 0) return
        const bounds = points.reduce(
          (b, p) => b.extend([p.lng, p.lat]),
          new maplibregl.LngLatBounds([points[0].lng, points[0].lat], [points[0].lng, points[0].lat]),
        )
        map.fitBounds(bounds, {
          padding: { top: (padding?.top ?? 0) + 40, right: (padding?.right ?? 0) + 40, bottom: (padding?.bottom ?? 0) + 40, left: (padding?.left ?? 0) + 40 },
          duration: 700,
          maxZoom: 16,
        })
      }}
      disabled={!canFit}
      aria-label="결과 전체 보기"
      className={cn(
        'grid place-items-center rounded-[var(--radius-button)] border border-[var(--material-regular-border)] bg-[var(--material-regular-background)] text-[var(--color-label-primary)] shadow-[var(--shadow-elevation1)] backdrop-blur-[var(--material-regular-blur)] transition-transform active:scale-95 disabled:opacity-40',
        className,
      )}
      style={{ width: 'var(--size-hit-min)', height: 'var(--size-hit-min)' }}
    >
      <Maximize className="h-4 w-4" />
    </button>
  )
}
