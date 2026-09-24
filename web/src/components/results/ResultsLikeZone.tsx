// 찜 칸: 오른쪽으로 넘긴 카드가 여기 작게 겹쳐 쌓이고, 찜한 곳마다 "여기로 결정"(v3 0절).
// 카드가 새로 들어오면(짧게) 배경이 도드라졌다 돌아온다 — ResultsSwipeDeck의 fly() 도착 신호와
// 짝을 맞추려는 시각 효과일 뿐, 별도 prop 없이 places.length 변화로 스스로 판단한다.

import * as React from 'react'
import { Button } from '@/components/foundation/button'
import { textRoleStyle } from '@/components/place/textRole'
import { cn } from '@/lib/utils'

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
  const [hit, setHit] = React.useState(false)
  const prevLength = React.useRef(places.length)

  React.useEffect(() => {
    if (places.length > prevLength.current) {
      setHit(true)
      const timer = setTimeout(() => setHit(false), 300)
      prevLength.current = places.length
      return () => clearTimeout(timer)
    }
    prevLength.current = places.length
  }, [places.length])

  const piled = places.slice(-4)

  return (
    <section
      className={cn('flex flex-col gap-2 rounded-[var(--radius-panel)] border border-dashed p-2.5 transition-colors', className)}
      style={{ borderColor: 'var(--color-separator)', backgroundColor: hit ? 'var(--color-background-secondary)' : 'transparent' }}
    >
      <div className="flex items-center gap-2" style={{ ...textRoleStyle('annotation'), fontWeight: 700, color: 'var(--color-label-primary)' }}>
        <span>♥ 찜 {places.length}</span>
        <span style={{ ...textRoleStyle('caption'), fontWeight: 400, color: 'var(--color-label-secondary)' }}>
          오른쪽으로 넘긴 카드가 여기 쌓여요
        </span>
      </div>

      {piled.length > 0 ? (
        <div className="relative h-14">
          {piled.map((place, k) => (
            <div
              key={place.id}
              className="absolute left-0 top-0 flex h-12 w-32 items-center overflow-hidden truncate rounded-[var(--radius-field)] border px-2"
              style={{
                transform: `translate(${k * 10}px, ${k * -3}px) rotate(${(k - (piled.length - 1) / 2) * 3}deg)`,
                zIndex: k,
                borderColor: 'var(--color-separator)',
                backgroundColor: 'var(--color-background-tertiary)',
                ...textRoleStyle('caption'),
                color: 'var(--color-label-primary)',
              }}
            >
              ♥ {place.displayName}
            </div>
          ))}
        </div>
      ) : null}

      {places.length > 0 ? (
        <ul className="flex flex-col gap-1.5">
          {places.map((place) => (
            <li key={place.id} className="flex items-center gap-2">
              <span className="min-w-0 flex-1 truncate" style={{ ...textRoleStyle('annotation'), color: 'var(--color-label-primary)' }}>
                {place.displayName}
              </span>
              <Button size="sm" onClick={() => onChoose(place.id)}>
                여기로 결정
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  )
}
