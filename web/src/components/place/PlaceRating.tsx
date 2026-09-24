// 평점·리뷰수 분포 막대 + 일본 평점 보정. docs/ux-evidence-modules.md §2.
// 계산은 전부 lib/format/rating.ts(computeRatingStrip/computeReviewCountStrip)가 하고, 이 부품은
// 그 결과만 그린다. 구글 결과에서만 값이 있고(카카오는 null), 표본 4곳 미만이면 ctx가 null이라
// 막대 없이 원시값만 보인다(§2.7 정직성 규칙).

import {
  computeRatingStrip,
  computeReviewCountStrip,
  formatCompactNumber,
  type DistributionContext,
} from '@/lib/format'
import { textRoleStyle } from './textRole'
import { readableColor } from './contrastColor'
import { cn } from '@/lib/utils'

export interface PlaceRatingProps {
  place: { rating?: number | null; reviewCount?: number | null; lat?: number | null; lng?: number | null }
  ctx?: DistributionContext | null
  /** 좁은 카드(size sm)에서 리뷰수 막대(부수 정보)를 빼 세로 공간을 아낀다 — 카드 안 스크롤을
   * 없애는 대신 낸 자리(감독 수정 발주 4번). */
  compact?: boolean
  className?: string
}

export function PlaceRating({ place, ctx, compact, className }: PlaceRatingProps) {
  if (place.rating == null) return null
  const ratingStrip = computeRatingStrip(place, ctx?.rating ?? null)
  const countStrip = computeReviewCountStrip(place, ctx?.count ?? null)

  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <div className="flex items-center gap-1" style={{ ...textRoleStyle('annotation'), color: 'var(--color-label-primary)' }}>
        <span aria-hidden="true">⭐</span>
        <span>{place.rating.toFixed(1)}</span>
        {place.reviewCount != null ? (
          <span style={{ color: 'var(--color-label-secondary)' }}>({formatCompactNumber(place.reviewCount)})</span>
        ) : null}
        {ratingStrip?.japanExcellent ? (
          <span
            className="whitespace-nowrap rounded-chip border px-1.5 py-0.5"
            style={{ ...textRoleStyle('caption'), color: readableColor.systemRed, borderColor: readableColor.systemRed }}
          >
            일본 기준 우수
          </span>
        ) : null}
      </div>

      {ratingStrip ? (
        <div className={ratingStrip.ticks.length > 0 ? 'mt-4' : 'mt-1'}>
          <div
            className="relative h-1.5 w-full rounded-full"
            style={{ backgroundColor: 'var(--color-fill-secondary)' }}
            role="img"
            aria-label={`평점 ${place.rating}, 이 결과 ${ratingStrip.n}곳 중 ${ratingStrip.qualifier}`}
          >
            <span
              className="absolute top-0 h-full w-px"
              style={{ left: `${ratingStrip.medianPct}%`, backgroundColor: 'var(--color-label-tertiary)' }}
            />
            {ratingStrip.ticks.map((tick) => {
              // 눈금 라벨은 트랙 양 끝에 붙으면 카드 밖으로 잘리므로(감독 확인) 표시 위치만
              // 8~92% 안으로 살짝 당긴다 — 점(마커)의 실제 위치는 그대로 두고 라벨만 보정.
              const labelPct = Math.min(92, Math.max(8, tick.pct))
              return (
                <span
                  key={tick.value}
                  className="absolute -top-4 whitespace-nowrap"
                  style={{ ...textRoleStyle('caption'), left: `${labelPct}%`, color: readableColor.systemRed, transform: 'translateX(-50%)' }}
                >
                  {tick.label}
                </span>
              )
            })}
            <span
              className="absolute top-1/2 size-2.5 -translate-y-1/2 rounded-full border-2"
              style={{ left: `${ratingStrip.pct}%`, transform: 'translate(-50%, -50%)', borderColor: 'var(--color-system-blue)', backgroundColor: 'var(--color-background-tertiary)' }}
            />
          </div>
          <div className="mt-1 flex justify-end">
            <span style={{ ...textRoleStyle('caption'), color: 'var(--color-label-tertiary)' }}>이 결과 {ratingStrip.n}곳 중</span>
          </div>
        </div>
      ) : null}

      {countStrip && !compact ? (
        <div className="flex items-center gap-1.5">
          <div className="h-1.5 w-16 overflow-hidden rounded-full" style={{ backgroundColor: 'var(--color-fill-secondary)' }}>
            <div className="h-full rounded-full" style={{ width: `${countStrip.pct}%`, backgroundColor: 'var(--color-system-indigo)' }} />
          </div>
          <span style={{ ...textRoleStyle('caption'), color: 'var(--color-label-tertiary)' }}>
            최다 {formatCompactNumber(countStrip.cMaxRaw)}
          </span>
        </div>
      ) : null}
    </div>
  )
}
