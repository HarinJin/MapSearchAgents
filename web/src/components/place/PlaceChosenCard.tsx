// 결정 카드. 카드 뭉치 자리를 대신한다(와이어프레임 3절). 길찾기·지도 링크·찜 목록으로 돌아가기·
// (있으면) 가이드 진입을 보여준다. 가이드 버튼은 자리만 — 실제 진입 여부는 화면(상위)이 정한다.
// 감독 수정 발주 1·7번: pointer-events-auto를 스스로 켜고, 분류는 마지막 단계만, 주소·전화를
// 보여주고(자가 점검 "표시 누락" 해소), "길찾기"는 실제 내비게이션 딥링크로 가는 채움 버튼,
// "찜 목록으로"는 글자 버튼으로 낮춘다.

import { Navigation } from 'lucide-react'
import { Button } from '@/components/foundation/button'
import { PlaceMapLink } from './PlaceMapLink'
import { PlaceDistance } from './PlaceDistance'
import { lastCategorySegment } from './categoryVisual'
import { cn } from '@/lib/utils'
import type { DistanceDisplayInput } from '@/lib/format'
import type { Place } from '@/lib/api/types'

export interface PlaceChosenCardPlace
  extends DistanceDisplayInput,
    Pick<
      Place,
      | 'id'
      | 'displayName'
      | 'categoryName'
      | 'categoryPath'
      | 'detailCategory'
      | 'formattedAddress'
      | 'roadAddress'
      | 'phone'
      | 'placeUrl'
      | 'provider'
      | 'lat'
      | 'lng'
    > {}

export interface PlaceChosenCardProps {
  place: PlaceChosenCardPlace
  onBackToShortlist: () => void
  onOpenGuide?: () => void
  className?: string
}

/** README 7번 발주 — 카카오/구글 실제 길찾기 딥링크. placeUrl(장소 상세 페이지)과는 다른 목적. */
function directionsUrl(place: PlaceChosenCardProps['place']): string | null {
  if (place.lat == null || place.lng == null) return null
  if (place.provider === 'google') {
    return `https://www.google.com/maps/dir/?api=1&destination=${place.lat},${place.lng}`
  }
  return `https://map.kakao.com/link/to/${encodeURIComponent(place.displayName)},${place.lat},${place.lng}`
}

export function PlaceChosenCard({ place, onBackToShortlist, onOpenGuide, className }: PlaceChosenCardProps) {
  const address = place.roadAddress || place.formattedAddress
  const category = lastCategorySegment(place)
  const directions = directionsUrl(place)

  return (
    <div
      className={cn('pointer-events-auto flex w-full flex-col gap-s rounded-card border-2 p-m', className)}
      style={{
        width: 'var(--size-card-w)',
        borderColor: 'var(--color-system-blue)',
        backgroundColor: 'var(--color-background-tertiary)',
        boxShadow: 'var(--shadow-elevation2)',
      }}
    >
      <span className="text-caption1 font-bold text-label-secondary">여기로 정했어요</span>
      <h3 className="truncate text-title3 text-label-primary">{place.displayName}</h3>
      <div className="flex items-center gap-2 text-label-secondary">
        {category ? <span className="shrink-0 whitespace-nowrap text-footnote">{category}</span> : null}
        <PlaceDistance place={place} />
      </div>
      {address ? <p className="truncate text-caption1 text-label-tertiary">{address}</p> : null}
      {place.phone ? <p className="truncate text-caption1 text-label-tertiary">{place.phone}</p> : null}

      <div className="flex flex-wrap items-center gap-2">
        {directions ? (
          <Button asChild size="sm">
            <a href={directions} target="_blank" rel="noopener noreferrer">
              <Navigation className="size-3.5" aria-hidden="true" /> 길찾기
            </a>
          </Button>
        ) : null}
        <PlaceMapLink placeUrl={place.placeUrl} provider={place.provider} />
        <Button variant="ghost" size="sm" onClick={onBackToShortlist}>
          찜 목록으로
        </Button>
        {onOpenGuide ? (
          <Button size="sm" variant="secondary" onClick={onOpenGuide}>
            여행 가이드 만들기
          </Button>
        ) : null}
      </div>
    </div>
  )
}
