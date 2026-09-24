// 내 위치. 발주서 5절 map-control, 3-2절 되묻기 카드의 "📍 지금 내 위치"와 짝을 이루는
// 지도 위 버튼. 브라우저 위치 권한을 물어 결과를 좌표 콜백으로 알린다 — clientLocation을
// 서버로 보내는 일은 부르는 쪽(화면 조립) 몫이다.
import { useState } from 'react'
import { LocateFixed } from 'lucide-react'

import { readMotionDurationMs } from '@/components/map-layer/cssVar'
import { useMapInstance } from '@/components/map-layer/MapContext'
import { tokens } from '@/tokens/tokens'
import { cn } from '@/lib/utils'

import type { LatLng } from '@/lib/geo'

export interface MapControlMyLocationProps {
  onLocate?: (location: LatLng) => void
  onError?: (message: string) => void
  className?: string
}

// motion.duration.long(450ms) — "지도 이동"이 이 토큰의 명시된 용례다(tokens.ts 참조).
const LOCATE_DURATION_MS = String(tokens.motion.duration.long.value)

export function MapControlMyLocation({ onLocate, onError, className }: MapControlMyLocationProps) {
  const map = useMapInstance()
  const [locating, setLocating] = useState(false)

  const handleClick = () => {
    if (!navigator.geolocation) {
      onError?.('이 브라우저는 위치 정보를 지원하지 않아요')
      return
    }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false)
        const location = { lat: pos.coords.latitude, lng: pos.coords.longitude }
        map?.flyTo({ center: [location.lng, location.lat], zoom: 15, duration: readMotionDurationMs(LOCATE_DURATION_MS) })
        onLocate?.(location)
      },
      (err) => {
        setLocating(false)
        onError?.(err.code === err.PERMISSION_DENIED ? '위치 권한이 없어요' : '위치를 확인할 수 없어요')
      },
      { enableHighAccuracy: true, timeout: 8000 },
    )
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={locating}
      aria-label="내 위치로 이동"
      aria-busy={locating}
      className={cn(
        // ShellOverlayFrame(부품공 A)이 조상에 pointer-events:none을 두므로 뿌리에서 다시 켠다(검수 지시 1번).
        'pointer-events-auto grid place-items-center rounded-[var(--radius-button)] border border-[var(--material-regular-border)] bg-[var(--material-regular-background)] text-[var(--color-system-blue)] shadow-[var(--shadow-elevation1)] backdrop-blur-[var(--material-regular-blur)] transition-transform active:scale-95 disabled:opacity-40',
        className,
      )}
      style={{ width: 'var(--size-hit-min)', height: 'var(--size-hit-min)' }}
    >
      <LocateFixed className={cn('h-4 w-4', locating && 'animate-pulse')} />
    </button>
  )
}
