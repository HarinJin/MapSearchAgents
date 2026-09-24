// 지도 확대/축소. 발주서 5절 map-control, 와이어프레임 4절 "좁은 화면은 숨김(두 손가락으로 대신)".
import { Minus, Plus } from 'lucide-react'

import { useMapInstance } from '@/components/map-layer/MapContext'
import { cn } from '@/lib/utils'

export interface MapControlZoomProps {
  /** 좁은 화면에서는 숨긴다(발주서 4절 ControlSlot 표) — 화면 폭 판단은 부르는 쪽이 한다. */
  hidden?: boolean
  className?: string
}

const GLASS_BUTTON =
  'grid place-items-center rounded-[var(--radius-button)] border border-[var(--material-regular-border)] bg-[var(--material-regular-background)] text-[var(--color-label-primary)] shadow-[var(--shadow-elevation1)] backdrop-blur-[var(--material-regular-blur)] transition-transform active:scale-95 disabled:opacity-40'

export function MapControlZoom({ hidden = false, className }: MapControlZoomProps) {
  const map = useMapInstance()

  if (hidden) return null

  return (
    <div className={cn('flex flex-col overflow-hidden rounded-[var(--radius-button)]', className)}>
      <button
        type="button"
        onClick={() => map?.zoomIn({ duration: 200 })}
        disabled={!map}
        aria-label="지도 확대"
        className={cn(GLASS_BUTTON, 'rounded-b-none border-b-0')}
        style={{ width: 'var(--size-hit-min)', height: 'var(--size-hit-min)' }}
      >
        <Plus className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={() => map?.zoomOut({ duration: 200 })}
        disabled={!map}
        aria-label="지도 축소"
        className={cn(GLASS_BUTTON, 'rounded-t-none')}
        style={{ width: 'var(--size-hit-min)', height: 'var(--size-hit-min)' }}
      >
        <Minus className="h-4 w-4" />
      </button>
    </div>
  )
}
