// 찜 칸: 오른쪽으로 넘긴 카드가 여기 작게 겹쳐 쌓이고, 찜한 곳마다 "여기로 결정"(v3 0절).
// 감독 수정 발주 6번: 쌓인 카드 더미와 이름 줄 목록을 동시에 보여주면 표현이 두 가지로 겹친다 —
// 기본은 쌓인 더미만 보이고, 누르면 펼쳐져 이름 줄 + "여기로 결정"이 나온다(한 가지 표현만).
// "여기로 결정"은 1차 행동(보내기)이 아니므로 파란 채움 대신 회색 채움을 쓴다.

import * as React from 'react'
import { ChevronDown, ChevronUp, Heart } from 'lucide-react'
import { Button } from '@/components/foundation/button'
import { HIT_AREA_BEFORE } from '@/components/foundation/hit-area'
import { cn } from '@/lib/utils'
import { tokens } from '@/tokens/tokens'

// check:js-literals 지적(2026-09-25) — 단위 없는 생 숫자 대신 motion.duration 토큰에서 읽는다.
// "카드가 여기 막 도착했다" 배경색 반짝임이라 시트/카드 opacity와 같은 길이(medium)를 쓴다.
const HIT_FLASH_MS = parseFloat(String(tokens.motion.duration.medium.value))

export interface ResultsLikeZonePlace {
  id: string
  displayName: string
}

export interface ResultsLikeZoneProps {
  places: ResultsLikeZonePlace[]
  onChoose: (id: string) => void
  className?: string
}

export function ResultsLikeZone({ places, onChoose, className }: ResultsLikeZoneProps) {
  const [expanded, setExpanded] = React.useState(false)
  const [hit, setHit] = React.useState(false)
  const prevLength = React.useRef(places.length)

  React.useEffect(() => {
    if (places.length > prevLength.current) {
      setHit(true)
      const timer = setTimeout(() => setHit(false), HIT_FLASH_MS)
      prevLength.current = places.length
      return () => clearTimeout(timer)
    }
    prevLength.current = places.length
  }, [places.length])

  const piled = places.slice(-4)

  return (
    <section
      className={cn('flex flex-col gap-2 rounded-panel border border-dashed p-s transition-colors', className)}
      style={{ borderColor: 'var(--color-separator)', backgroundColor: hit ? 'var(--color-background-secondary)' : 'transparent' }}
    >
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        disabled={places.length === 0}
        className={cn('relative flex items-center gap-2 text-left disabled:cursor-default', HIT_AREA_BEFORE)}
      >
        <Heart className="size-4 shrink-0 text-label-primary" aria-hidden="true" fill={places.length > 0 ? 'currentColor' : 'none'} />
        <span className="shrink-0 whitespace-nowrap text-footnote font-semibold text-label-primary">찜 {places.length}</span>
        {places.length === 0 ? (
          <span className="truncate text-caption1 text-label-secondary">오른쪽으로 넘긴 카드가 여기 쌓여요</span>
        ) : (
          <span className="ml-auto shrink-0 text-label-tertiary">
            {expanded ? <ChevronUp className="size-4" aria-hidden="true" /> : <ChevronDown className="size-4" aria-hidden="true" />}
          </span>
        )}
      </button>

      {places.length > 0 && !expanded ? (
        <div className="relative h-14">
          {piled.map((place, k) => (
            <div
              key={place.id}
              className="absolute left-0 top-0 flex h-12 w-32 items-center truncate rounded-field border px-2 text-caption1 text-label-primary"
              style={{
                transform: `translate(${k * 10}px, ${k * -3}px) rotate(${(k - (piled.length - 1) / 2) * 3}deg)`,
                zIndex: k,
                borderColor: 'var(--color-separator)',
                backgroundColor: 'var(--color-background-tertiary)',
              }}
            >
              ♥ {place.displayName}
            </div>
          ))}
        </div>
      ) : null}

      {places.length > 0 && expanded ? (
        <ul className="flex flex-col gap-1.5">
          {places.map((place) => (
            <li key={place.id} className="flex items-center gap-2">
              <span className="min-w-0 flex-1 truncate text-footnote text-label-primary">{place.displayName}</span>
              <Button size="sm" variant="secondary" onClick={() => onChoose(place.id)}>
                여기로 결정
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  )
}
