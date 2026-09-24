// 찜 목록(다 넘겼거나 "찜 N"을 눌렀을 때). 찜한 곳을 가로 스크롤로 나란히 보여주고, 카드마다
// "여기로 결정". 찜 0곳이면 "카드 다시 넘겨 보기"만 안내한다(와이어프레임 3절, 5절 상태 슬롯).

import { Button } from '@/components/foundation/button'
import { PlaceMapLink } from './PlaceMapLink'
import { PlaceDistance } from './PlaceDistance'
import { textRoleStyle } from './textRole'
import { cn } from '@/lib/utils'
import type { DistanceDisplayInput } from '@/lib/format'
import type { Place } from '@/lib/api/types'

export interface PlaceShortlistPlace extends DistanceDisplayInput, Pick<Place, 'id' | 'displayName' | 'categoryName' | 'placeUrl' | 'provider'> {}

export interface PlaceShortlistProps {
  places: PlaceShortlistPlace[]
  onChoose: (id: string) => void
  onBackToDeck: () => void
  className?: string
}

export function PlaceShortlist({ places, onChoose, onBackToDeck, className }: PlaceShortlistProps) {
  if (places.length === 0) {
    return (
      <div
        className={cn('flex flex-col items-center gap-2 rounded-[var(--radius-card)] border p-4 text-center', className)}
        style={{ borderColor: 'var(--color-separator)', backgroundColor: 'var(--color-background-tertiary)' }}
      >
        <b style={{ ...textRoleStyle('body'), color: 'var(--color-label-primary)' }}>다 봤어요</b>
        <p style={{ ...textRoleStyle('annotation'), color: 'var(--color-label-secondary)' }}>
          찜한 곳이 없어요. 카드를 다시 넘겨 보거나 조건을 바꿔 다시 물어보세요.
        </p>
        <Button variant="outline" size="sm" onClick={onBackToDeck}>
          카드 다시 넘겨 보기
        </Button>
      </div>
    )
  }

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <div className="flex items-center justify-between">
        <b style={{ ...textRoleStyle('body'), color: 'var(--color-label-primary)' }}>찜한 곳 중에서 골라 주세요</b>
        <Button variant="ghost" size="sm" onClick={onBackToDeck}>
          카드 다시 넘겨 보기
        </Button>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {places.map((place) => (
          <div
            key={place.id}
            className="flex w-40 shrink-0 flex-col gap-1.5 rounded-[var(--radius-card)] border p-2.5"
            style={{ borderColor: 'var(--color-separator)', backgroundColor: 'var(--color-background-tertiary)' }}
          >
            <span className="truncate" style={{ ...textRoleStyle('annotation'), fontWeight: 600, color: 'var(--color-label-primary)' }}>
              {place.displayName}
            </span>
            <span className="truncate" style={{ ...textRoleStyle('caption'), color: 'var(--color-label-secondary)' }}>
              {place.categoryName}
            </span>
            <PlaceDistance place={place} />
            <div className="flex items-center justify-between gap-1">
              <PlaceMapLink placeUrl={place.placeUrl} provider={place.provider} className="px-1.5 py-0" />
              <Button size="sm" onClick={() => onChoose(place.id)}>
                여기로 결정
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
