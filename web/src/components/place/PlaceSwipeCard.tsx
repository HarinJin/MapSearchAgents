// 카드 뭉치 한 장의 정적 내용(사진·이름·거리·이유·근거·지도 링크). 끌기·날아가기 같은 조작은
// results/ResultsSwipeDeck이 이 부품을 감싸서 맡는다(발주서 5절 역할 분리).
// 데이터는 전부 props로만 받는다 — 서버·가게를 직접 부르지 않는다.

import { PlacePhoto } from './PlacePhoto'
import { PlaceDistance } from './PlaceDistance'
import { PlaceOpenStatus } from './PlaceOpenStatus'
import { PlacePriceBadge } from './PlacePriceBadge'
import { PlaceRating } from './PlaceRating'
import { PlaceEvidenceBadge } from './PlaceEvidenceBadge'
import { PlaceMapLink } from './PlaceMapLink'
import { textRoleStyle } from './textRole'
import { cn } from '@/lib/utils'
import type { DistanceDisplayInput, DistributionContext, RouteInfoInput } from '@/lib/format'
import type { EvidenceItem, Place } from '@/lib/api/types'

export interface PlaceSwipeCardPlace
  extends DistanceDisplayInput,
    RouteInfoInput,
    Pick<
      Place,
      | 'id'
      | 'displayName'
      | 'categoryCode'
      | 'categoryName'
      | 'categoryGroupName'
      | 'placeUrl'
      | 'provider'
      | 'photoUrl'
      | 'openNow'
      | 'closingWarning'
      | 'priceLevel'
      | 'rating'
      | 'reviewCount'
      | 'lat'
      | 'lng'
    > {}

export interface PlaceSwipeCardEvidenceEntry extends EvidenceItem {
  /** understood.conditions[]/answer.conditions[]에서 찾은 사람이 읽는 조건 라벨. */
  label?: string
}

export interface PlaceSwipeCardProps {
  place: PlaceSwipeCardPlace
  index: number
  note?: string | null
  evidence?: PlaceSwipeCardEvidenceEntry[]
  distributionCtx?: DistributionContext | null
  distanceMethod?: 'straight-line' | null
  size?: 'md' | 'sm'
  className?: string
}

export function PlaceSwipeCard({ place, index, note, evidence, distributionCtx, distanceMethod, size = 'md', className }: PlaceSwipeCardProps) {
  const topEvidence = (evidence ?? []).slice(0, 3)
  const hiddenEvidenceCount = Math.max(0, (evidence?.length ?? 0) - topEvidence.length)
  const widthVar = size === 'sm' ? 'var(--size-card-w-sm)' : 'var(--size-card-w)'
  const heightVar = size === 'sm' ? 'var(--size-card-h-sm)' : 'var(--size-card-h)'

  return (
    <article
      className={cn('flex h-full w-full flex-col overflow-hidden rounded-[var(--radius-card)] border p-3', className)}
      style={{
        width: widthVar,
        height: heightVar,
        backgroundColor: 'var(--color-background-tertiary)',
        borderColor: 'var(--color-separator)',
        boxShadow: 'var(--shadow-elevation2)',
        gap: 'var(--space-s)',
      }}
    >
      <PlacePhoto
        photoUrl={place.photoUrl}
        categoryCode={place.categoryCode}
        categoryName={place.categoryName}
        categoryGroupName={place.categoryGroupName}
        alt={place.displayName}
        className="shrink-0 flex-[0_0_42%]"
      />

      {/* 사진 아래는 장소마다 채워지는 정보량이 다르다(평점·가격·근거 유무). flex 자식이 카드
          고정 높이({size} 기준 380/300px) 아래로 짓눌려 글자가 잘리는 대신, 이 안쪽 칸이
          스스로 줄어들며 넘치면 세로로 스크롤한다. */}
      <div className="flex min-h-0 flex-1 flex-col gap-[var(--space-s)] overflow-y-auto">
        <h3
          className="shrink-0 truncate"
          style={{ ...textRoleStyle('h3'), color: 'var(--color-label-primary)' }}
        >
          {index}. {place.displayName}
        </h3>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <PlaceDistance place={place} distanceMethod={distanceMethod} routeInfo={place} />
          {place.provider === 'google' ? <PlaceOpenStatus openNow={place.openNow} closingWarning={place.closingWarning} /> : null}
          <PlacePriceBadge place={place} />
        </div>

        <PlaceRating place={place} ctx={distributionCtx} className="shrink-0" />

        {note ? (
          <p
            className="line-clamp-2 shrink-0"
            style={{ ...textRoleStyle('body'), color: 'var(--color-label-primary)' }}
          >
            {note}
          </p>
        ) : null}

        <div className="mt-auto flex shrink-0 flex-wrap items-center gap-1">
          {topEvidence.map((item) => (
            <PlaceEvidenceBadge key={item.conditionId} item={item} label={item.label} />
          ))}
          {hiddenEvidenceCount > 0 ? (
            <span style={{ ...textRoleStyle('caption'), color: 'var(--color-label-tertiary)' }}>+{hiddenEvidenceCount}개 조건 보기</span>
          ) : null}
          <PlaceMapLink placeUrl={place.placeUrl} provider={place.provider} />
        </div>
      </div>
    </article>
  )
}
