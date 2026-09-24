// 카드 뭉치 한 장의 정적 내용(사진·이름·거리·이유·근거·지도 링크). 끌기·날아가기 같은 조작은
// results/ResultsSwipeDeck이 이 부품을 감싸서 맡는다(발주서 5절 역할 분리).
// 데이터는 전부 props로만 받는다 — 서버·가게를 직접 부르지 않는다.
//
// 감독 수정 발주 4번: 카드 높이는 내용에 맞추되 최소 240px · 최대 {card-h}로 접는다(고정 380px가
// 아니다). 카드 안 스크롤은 없앤다 — 대신 이유는 2줄, 근거 배지는 상위 3개+"N개 더"로 늘 억제한다.
// 주소 한 줄(roadAddress 우선)을 이름 아래에 그린다(자가 점검 "표시 누락" 경고 해소).

import { PlacePhoto } from './PlacePhoto'
import { PlaceDistance } from './PlaceDistance'
import { PlaceOpenStatus } from './PlaceOpenStatus'
import { PlacePriceBadge } from './PlacePriceBadge'
import { PlaceRating } from './PlaceRating'
import { PlaceEvidenceBadge } from './PlaceEvidenceBadge'
import { PlaceMapLink } from './PlaceMapLink'
import { Skeleton } from '@/components/foundation/skeleton'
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
      | 'categoryPath'
      | 'detailCategory'
      | 'formattedAddress'
      | 'roadAddress'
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
  /** 답변(understood/answer)이 아직 안 왔을 때만 true로 넘긴다 — 그때만 이유 자리에 뼈대 줄을 그린다.
   * 답변이 이미 왔는데 이 장소만 note가 없으면(실제로 없는 것) 기본값 false로 아무것도 안 그린다. */
  awaitingNote?: boolean
  evidence?: PlaceSwipeCardEvidenceEntry[]
  distributionCtx?: DistributionContext | null
  distanceMethod?: 'straight-line' | null
  size?: 'md' | 'sm'
  className?: string
}

const MAX_EVIDENCE = 3

export function PlaceSwipeCard({
  place,
  index,
  note,
  awaitingNote = false,
  evidence,
  distributionCtx,
  distanceMethod,
  size = 'md',
  className,
}: PlaceSwipeCardProps) {
  const topEvidence = (evidence ?? []).slice(0, MAX_EVIDENCE)
  const hiddenEvidenceCount = Math.max(0, (evidence?.length ?? 0) - topEvidence.length)
  const widthVar = size === 'sm' ? 'var(--size-card-w-sm)' : 'var(--size-card-w)'
  const maxHeightVar = size === 'sm' ? 'var(--size-card-h-sm)' : 'var(--size-card-h)'
  const address = place.roadAddress || place.formattedAddress

  return (
    <article
      className={cn('flex min-h-60 w-full flex-col gap-xs overflow-hidden rounded-card border p-m', className)}
      style={{
        width: widthVar,
        maxHeight: maxHeightVar,
        backgroundColor: 'var(--color-background-tertiary)',
        borderColor: 'var(--color-separator)',
        boxShadow: 'var(--shadow-elevation2)',
      }}
    >
      <PlacePhoto
        photoUrl={place.photoUrl}
        categoryCode={place.categoryCode}
        categoryName={place.categoryName}
        categoryGroupName={place.categoryGroupName}
        categoryPath={place.categoryPath}
        detailCategory={place.detailCategory}
        provider={place.provider}
        alt={place.displayName}
        className={place.photoUrl ? cn('shrink-0 w-full', size === 'sm' ? 'h-16' : 'h-24') : undefined}
      />

      <h3 className="shrink-0 truncate text-title3 text-label-primary">
        {index}. {place.displayName}
      </h3>

      {address ? <p className="shrink-0 truncate text-caption1 text-label-tertiary">{address}</p> : null}

      <div className="flex shrink-0 flex-wrap items-center gap-s">
        <PlaceDistance place={place} distanceMethod={distanceMethod} routeInfo={place} compact={size === 'sm'} />
        {place.provider === 'google' ? <PlaceOpenStatus openNow={place.openNow} closingWarning={place.closingWarning} /> : null}
        <PlacePriceBadge place={place} />
      </div>

      <PlaceRating place={place} ctx={distributionCtx} compact={size === 'sm'} className="shrink-0" />

      {note ? (
        <p className="line-clamp-2 shrink-0 text-body text-label-primary">{note}</p>
      ) : awaitingNote ? (
        <div className="flex shrink-0 flex-col gap-1.5" aria-hidden="true">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-4/5" />
        </div>
      ) : null}

      <div className="mt-auto flex shrink-0 flex-wrap items-center gap-xs">
        {topEvidence.map((item) => (
          <PlaceEvidenceBadge key={item.conditionId} item={item} label={item.label} />
        ))}
        {hiddenEvidenceCount > 0 ? (
          <span className="whitespace-nowrap text-caption1 text-label-tertiary">+{hiddenEvidenceCount}개 더</span>
        ) : null}
        <PlaceMapLink placeUrl={place.placeUrl} provider={place.provider} />
      </div>
    </article>
  )
}
