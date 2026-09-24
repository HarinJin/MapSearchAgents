// 평점 분포·일본 평점 보정. app/public/app.js의 isJapanCoord()/computeDistributionContext()/
// buildJapanRatingTicksHtml()/buildDistributionStripHtml() 계산부를 그대로 옮기되,
// HTML 문자열 대신 컴포넌트가 그릴 구조화된 데이터를 돌려준다(docs/ux-evidence-modules.md §2).

// 일본의 대략적인 위경도 박스 — searchParams에 지역 코드가 없어 클라이언트에서 쓸 수
// 있는 유일한 지역 신호다(§2.3).
export const JAPAN_BOUNDS = { latMin: 24, latMax: 46, lngMin: 122, lngMax: 154 }

export function isJapanCoord(lat: number | null | undefined, lng: number | null | undefined): boolean {
  if (lat == null || lng == null) return false
  return lat >= JAPAN_BOUNDS.latMin && lat <= JAPAN_BOUNDS.latMax && lng >= JAPAN_BOUNDS.lngMin && lng <= JAPAN_BOUNDS.lngMax
}

function median(sortedValues: number[]): number {
  const n = sortedValues.length
  const mid = Math.floor(n / 2)
  return n % 2 ? sortedValues[mid] : (sortedValues[mid - 1] + sortedValues[mid]) / 2
}

export type DistributionQualifier = '상위권' | '중간권' | '하위권'

/** "이 결과 N곳 중 상위/중간/하위권" — 위치뿐 아니라 문구로도 알 수 있게(접근성, §2.5). */
export function distributionQualifier(pct: number): DistributionQualifier {
  if (pct >= 66) return '상위권'
  if (pct <= 33) return '하위권'
  return '중간권'
}

export interface RatingDistributionContext {
  rMin: number
  rMax: number
  rMedian: number
  n: number
}

export interface ReviewCountDistributionContext {
  cMin: number
  cMax: number
  cMaxRaw: number
  n: number
}

export interface DistributionContext {
  rating: RatingDistributionContext | null
  count: ReviewCountDistributionContext | null
}

export interface DistributionPlaceLike {
  provider?: string | null
  rating?: number | null
  reviewCount?: number | null
}

/**
 * 표본이 너무 작으면(4곳 미만) 분포가 의미 없으므로 각 축(평점/리뷰수)을 독립적으로
 * null 처리한다 — 그 경우 호출부는 막대는 숨기고 원값만 보여준다(§2.3/§2.7).
 */
export function computeDistributionContext(places: DistributionPlaceLike[]): DistributionContext {
  const rated = places.filter((p) => p.provider === 'google' && p.rating != null)
  const counted = places.filter((p) => p.provider === 'google' && p.reviewCount != null)
  const ctx: DistributionContext = { rating: null, count: null }

  if (rated.length >= 4) {
    const values = rated.map((p) => p.rating as number)
    const sorted = [...values].sort((a, b) => a - b)
    ctx.rating = { rMin: sorted[0], rMax: sorted[sorted.length - 1], rMedian: median(sorted), n: rated.length }
  }

  if (counted.length >= 4) {
    const logs = counted.map((p) => Math.log10(Math.max(1, p.reviewCount as number)))
    ctx.count = {
      cMin: Math.min(...logs),
      cMax: Math.max(...logs),
      cMaxRaw: Math.max(...counted.map((p) => p.reviewCount as number)),
      n: counted.length,
    }
  }

  return ctx
}

// 일본 평점은 낮게 나오는 경향이 있다(§2.4 / slang-travel-jp.md). 이 눈금은 원본
// 최소-최대 막대 위에 얹는 참고선일 뿐, 평점 자체를 다시 계산하지 않는다.
const JAPAN_RATING_TICKS = [
  { value: 3.5, label: '3.5준수' },
  { value: 4.0, label: '4.0우수(일본기준)' },
]

export interface RatingTick {
  value: number
  label: string
  pct: number
}

export function computeJapanRatingTicks(rMin: number, rMax: number): RatingTick[] {
  if (rMax === rMin) return []
  return JAPAN_RATING_TICKS.filter((m) => m.value >= rMin && m.value <= rMax).map((m) => ({
    ...m,
    pct: ((m.value - rMin) / (rMax - rMin)) * 100,
  }))
}

export interface RatingStripData {
  pct: number
  medianPct: number
  n: number
  qualifier: DistributionQualifier
  isJapan: boolean
  /** 일본 기준으로 4.0 이상이면 "일본 기준 우수" 배지. */
  japanExcellent: boolean
  ticks: RatingTick[]
}

export function computeRatingStrip(
  place: { rating?: number | null; lat?: number | null; lng?: number | null },
  ctx: RatingDistributionContext | null,
): RatingStripData | null {
  if (!ctx || place.rating == null) return null
  const { rMin, rMax, rMedian, n } = ctx
  const pct = rMax === rMin ? 50 : ((place.rating - rMin) / (rMax - rMin)) * 100
  const medianPct = rMax === rMin ? 50 : ((rMedian - rMin) / (rMax - rMin)) * 100
  const isJapan = isJapanCoord(place.lat, place.lng)
  return {
    pct,
    medianPct,
    n,
    qualifier: distributionQualifier(pct),
    isJapan,
    japanExcellent: isJapan && place.rating >= 4.0,
    ticks: isJapan ? computeJapanRatingTicks(rMin, rMax) : [],
  }
}

export interface ReviewCountStripData {
  pct: number
  n: number
  qualifier: DistributionQualifier
  cMaxRaw: number
}

export function computeReviewCountStrip(
  place: { reviewCount?: number | null },
  ctx: ReviewCountDistributionContext | null,
): ReviewCountStripData | null {
  if (!ctx || place.reviewCount == null) return null
  const { cMin, cMax, cMaxRaw, n } = ctx
  const lv = Math.log10(Math.max(1, place.reviewCount))
  const pct = cMax === cMin ? 50 : ((lv - cMin) / (cMax - cMin)) * 100
  return { pct, n, qualifier: distributionQualifier(pct), cMaxRaw }
}

export function formatCompactNumber(n: number | null | undefined): string {
  if (n == null) return ''
  if (n >= 10000) return `${(n / 10000).toFixed(1)}만`
  if (n >= 1000) return `${(n / 1000).toFixed(1)}천`
  return String(n)
}
