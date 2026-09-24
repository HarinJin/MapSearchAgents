// 결정 카드. 카드 뭉치 자리를 대신한다(와이어프레임 3절). 길찾기(placeUrl)·찜 목록으로 돌아가기·
// (있으면) 가이드 진입을 보여준다. 가이드 버튼은 자리만 — 실제 진입 여부는 화면(상위)이 정한다.

import { Button } from '@/components/foundation/button'
import { PlaceMapLink } from './PlaceMapLink'
import { PlaceDistance } from './PlaceDistance'
import { textRoleStyle } from './textRole'
import { cn } from '@/lib/utils'
import type { DistanceDisplayInput } from '@/lib/format'
import type { Place } from '@/lib/api/types'

export interface PlaceChosenCardPlace extends DistanceDisplayInput, Pick<Place, 'id' | 'displayName' | 'categoryName' | 'placeUrl' | 'provider'> {}

export interface PlaceChosenCardProps {
  place: PlaceChosenCardPlace
  onBackToShortlist: () => void
  onOpenGuide?: () => void
  className?: string
}

export function PlaceChosenCard({ place, onBackToShortlist, onOpenGuide, className }: PlaceChosenCardProps) {
  return (
    <div
      className={cn('flex w-full flex-col gap-2 rounded-[var(--radius-card)] border-2 p-3', className)}
      style={{
        width: 'var(--size-card-w)',
        borderColor: 'var(--color-system-blue)',
        backgroundColor: 'var(--color-background-tertiary)',
        boxShadow: 'var(--shadow-elevation2)',
      }}
    >
      <span style={{ ...textRoleStyle('caption'), fontWeight: 700, color: 'var(--color-label-secondary)' }}>여기로 정했어요</span>
      <h3 style={{ ...textRoleStyle('h3'), color: 'var(--color-label-primary)' }}>{place.displayName}</h3>
      <div className="flex items-center gap-2" style={{ color: 'var(--color-label-secondary)' }}>
        <span style={{ ...textRoleStyle('annotation') }}>{place.categoryName}</span>
        <PlaceDistance place={place} />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <PlaceMapLink placeUrl={place.placeUrl} provider={place.provider} />
        <Button variant="outline" size="sm" onClick={onBackToShortlist}>
          찜 목록으로
        </Button>
        {onOpenGuide ? (
          <Button size="sm" onClick={onOpenGuide}>
            여행 가이드 만들기
          </Button>
        ) : null}
      </div>
    </div>
  )
}
