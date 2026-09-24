// 가격대 표기. app/public/app.js PRICE_LEVEL_INFO/currencySymbolFor()/
// buildPriceBadgeHtml()/buildPriceDistributionSummaryHtml()를 그대로 옮겼다.

import { isJapanCoord } from './rating'

export const PRICE_LEVEL_INFO: Record<string, { tier: number; label: string }> = {
  PRICE_LEVEL_FREE: { tier: 1, label: '저렴' },
  PRICE_LEVEL_INEXPENSIVE: { tier: 1, label: '저렴' },
  PRICE_LEVEL_MODERATE: { tier: 2, label: '보통' },
  PRICE_LEVEL_EXPENSIVE: { tier: 3, label: '비쌈' },
  PRICE_LEVEL_VERY_EXPENSIVE: { tier: 4, label: '매우 비쌈' },
}

/** 일본 안이면 ¥, 밖이면 $ — region 코드가 searchParams에 없어 좌표로만 판단한다. */
export function currencySymbolFor(place: { lat?: number | null; lng?: number | null }): '¥' | '$' {
  return isJapanCoord(place.lat, place.lng) ? '¥' : '$'
}

export interface PriceBadgeData {
  label: string
  symbol: string
  tier: number
}

export function computePriceBadge(place: {
  priceLevel?: string | null
  lat?: number | null
  lng?: number | null
}): PriceBadgeData | null {
  if (!place.priceLevel) return null
  const info = PRICE_LEVEL_INFO[place.priceLevel]
  if (!info) return null
  const symbol = currencySymbolFor(place).repeat(info.tier)
  return { label: info.label, symbol, tier: info.tier }
}

export interface PriceDistributionSummaryTier {
  tier: number
  count: number
  symbol: string
}

/** 목록 머리줄 "¥ 5곳 · ¥¥ 7곳" 요약 — priceLevel이 있는 구글 결과에서만 만들어진다. */
export function computePriceDistributionSummary(
  places: { provider?: string | null; priceLevel?: string | null; lat?: number | null; lng?: number | null }[],
): PriceDistributionSummaryTier[] {
  const priced = places.filter((p) => p.provider === 'google' && p.priceLevel && PRICE_LEVEL_INFO[p.priceLevel])
  if (!priced.length) return []
  const symbol = currencySymbolFor(priced[0])
  return [1, 2, 3, 4]
    .map((tier) => ({
      tier,
      count: priced.filter((p) => PRICE_LEVEL_INFO[p.priceLevel as string].tier === tier).length,
      symbol: symbol.repeat(tier),
    }))
    .filter((t) => t.count > 0)
}
