// 리뷰 근거 온디맨드(유료). docs/ux-evidence-modules.md §3. 비용을 먼저 보여주고 확인받은 뒤에만
// 부른다(발주서 8절 3번). 서버 호출은 이 부품 밖(화면)이 하고, 여기는 상태와 결과만 그린다.

import { Button } from '@/components/foundation/button'
import { textRoleStyle } from './textRole'
import { cn } from '@/lib/utils'
import type { PlaceReview, ReviewsResponse } from '@/lib/api/types'

export type ReviewEvidenceStatus = 'collapsed' | 'confirm' | 'loading' | 'loaded' | 'error'

export interface PlaceReviewEvidenceProps {
  status: ReviewEvidenceStatus
  estimatedCost?: number
  reviews?: PlaceReview[]
  signals?: ReviewsResponse['signals']
  errorMessage?: string
  onOpen: () => void
  onConfirm: () => void
  onCancel: () => void
  className?: string
}

function highlightKeywords(text: string, hits: { keyword: string }[] | undefined) {
  if (!hits?.length) return text
  const keywords = [...new Set(hits.map((h) => h.keyword))].filter(Boolean)
  if (!keywords.length) return text
  const pattern = new RegExp(`(${keywords.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'g')
  return text.split(pattern).map((part, i) =>
    keywords.includes(part) ? (
      <mark key={i} style={{ backgroundColor: 'var(--color-condition-partial-bg)', color: 'var(--color-condition-partial-text)' }}>
        {part}
      </mark>
    ) : (
      <span key={i}>{part}</span>
    ),
  )
}

export function PlaceReviewEvidence({
  status,
  estimatedCost,
  reviews,
  signals,
  errorMessage,
  onOpen,
  onConfirm,
  onCancel,
  className,
}: PlaceReviewEvidenceProps) {
  if (status === 'collapsed') {
    return (
      <Button variant="link" size="sm" onClick={onOpen} className={className}>
        리뷰 근거 보기 ▾
      </Button>
    )
  }

  return (
    <div
      className={cn('flex flex-col gap-2 rounded-[var(--radius-card)] border p-3', className)}
      style={{ borderColor: 'var(--color-separator)', backgroundColor: 'var(--color-background-secondary)' }}
    >
      {status === 'confirm' ? (
        <>
          <p style={{ ...textRoleStyle('annotation'), color: 'var(--color-label-primary)' }}>
            리뷰 근거를 보려면 약 ${estimatedCost?.toFixed(3) ?? '0.025'}가 듭니다(장소당 1회, 다시 열면 무료).
          </p>
          <div className="flex gap-2">
            <Button size="sm" onClick={onConfirm}>
              확인하고 보기
            </Button>
            <Button size="sm" variant="ghost" onClick={onCancel}>
              취소
            </Button>
          </div>
        </>
      ) : null}

      {status === 'loading' ? <p style={{ ...textRoleStyle('annotation'), color: 'var(--color-label-secondary)' }}>리뷰 가져오는 중…</p> : null}

      {status === 'error' ? (
        <p style={{ ...textRoleStyle('annotation'), color: 'var(--color-system-red)' }}>⚠️ {errorMessage ?? '리뷰를 가져오지 못했어요.'}</p>
      ) : null}

      {status === 'loaded' ? (
        <>
          {signals?.polarized ? (
            <p
              className="rounded-[var(--radius-field)] border px-2 py-1"
              style={{ ...textRoleStyle('caption'), borderColor: 'var(--color-condition-unmet-border)', backgroundColor: 'var(--color-condition-unmet-bg)', color: 'var(--color-condition-unmet-text)' }}
            >
              ⚠️ 표시된 리뷰 표본에 낮은 점수가 섞여 있어요.
            </p>
          ) : null}
          {signals?.koreanReviewTrend ? (
            <p
              className="rounded-[var(--radius-field)] border px-2 py-1"
              style={{ ...textRoleStyle('caption'), borderColor: 'var(--color-condition-partial-border)', backgroundColor: 'var(--color-condition-partial-bg)', color: 'var(--color-condition-partial-text)' }}
            >
              ⚑ 한국어 리뷰 경향: {signals.koreanReviewTrend}
            </p>
          ) : null}

          <ul className="flex flex-col gap-2">
            {(reviews ?? []).map((review, i) => {
              const keywordHits = (signals?.keywords as unknown as { keyword: string; reviewIndex: number }[] | undefined)?.filter(
                (h) => h.reviewIndex === i,
              )
              return (
                <li key={`${review.author}-${i}`} className="flex flex-col gap-0.5">
                  <span style={{ ...textRoleStyle('caption'), color: 'var(--color-label-secondary)' }}>
                    {'★'.repeat(Math.round(review.rating))} {review.author} · {review.time}
                    {review.language ? ` · ${review.language}` : ''}
                  </span>
                  <p style={{ ...textRoleStyle('annotation'), color: 'var(--color-label-primary)' }}>
                    {highlightKeywords(review.text, keywordHits)}
                  </p>
                </li>
              )
            })}
          </ul>

          <p style={{ ...textRoleStyle('caption'), color: 'var(--color-label-tertiary)' }}>
            ⓘ 구글 리뷰는 장소당 최대 5개, 구글이 선별한 표본이라 전체를 대표하지 않습니다.
          </p>
        </>
      ) : null}
    </div>
  )
}
