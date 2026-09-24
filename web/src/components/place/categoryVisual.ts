// 카테고리별 색·이모지·이름. 카카오 카테고리 코드(FD6/CE7/AT4/CT1/AD5)는 직접 매핑하고,
// 구글은 코드가 영문 타입 문자열(예: "ramen_restaurant")이라 텍스트로 추정한다.
// 색은 반드시 tokens.ts의 color.category.*(web/src/styles/tokens.css --color-category-*)를 쓴다.
// place/·results/ 두 역할군에서 같이 쓰는 내부 도우미라 컴포넌트로 등록하지 않는다.

export interface CategoryVisual {
  colorVar: string
  emoji: string
  label: string
}

const KAKAO_MAP: Record<string, CategoryVisual> = {
  FD6: { colorVar: 'var(--color-category-restaurant)', emoji: '🍽️', label: '음식점' },
  CE7: { colorVar: 'var(--color-category-cafe)', emoji: '☕', label: '카페' },
  AT4: { colorVar: 'var(--color-category-attraction)', emoji: '🗺️', label: '관광명소' },
  CT1: { colorVar: 'var(--color-category-culture)', emoji: '🎭', label: '문화시설' },
  AD5: { colorVar: 'var(--color-category-lodging)', emoji: '🛏️', label: '숙박' },
}

const DEFAULT_VISUAL: CategoryVisual = { colorVar: 'var(--color-category-default)', emoji: '📍', label: '기타' }

function guessFromText(text: string): CategoryVisual | null {
  const t = text.toLowerCase()
  if (/cafe|coffee|카페|dessert|bakery|디저트|베이커리/.test(t)) return KAKAO_MAP.CE7
  if (/restaurant|food|음식|noodle|ramen|한식|일식|중식|분식|국밥/.test(t)) return KAKAO_MAP.FD6
  if (/lodging|hotel|숙박|호텔|모텔/.test(t)) return KAKAO_MAP.AD5
  if (/museum|culture|문화|gallery|전시/.test(t)) return KAKAO_MAP.CT1
  if (/tourist|attraction|관광|park|명소/.test(t)) return KAKAO_MAP.AT4
  return null
}

export function resolveCategoryVisual(place: {
  categoryCode?: string | null
  categoryName?: string | null
  categoryGroupName?: string | null
}): CategoryVisual {
  const code = place.categoryCode ?? ''
  if (KAKAO_MAP[code]) return KAKAO_MAP[code]
  const guess = guessFromText([place.categoryGroupName, place.categoryName, code].filter(Boolean).join(' '))
  return guess ?? DEFAULT_VISUAL
}
