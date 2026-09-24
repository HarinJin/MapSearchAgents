// GET /api/reviews — 장소별 리뷰 근거 보기(구글만, 장소당 유료 1회, README 3-3/4-1절).
// 정식 응답 필드가 fixtures에 없어 docs/frontend-build-requests.md에 확정 요청을 남겼다
// (lib/api/types.ts의 ReviewsResponse 주석 참고).

import type { ReviewsResponse } from './types'

export class ReviewsRequestError extends Error {
  status?: number
  constructor(message: string, status?: number) {
    super(message)
    this.name = 'ReviewsRequestError'
    this.status = status
  }
}

export async function getReviews(placeId: string, session: string): Promise<ReviewsResponse> {
  const params = new URLSearchParams({ placeId, session })
  const res = await fetch(`/api/reviews?${params.toString()}`)
  if (!res.ok) {
    throw new ReviewsRequestError(`리뷰 조회 실패 (${res.status})`, res.status)
  }
  return (await res.json()) as ReviewsResponse
}
