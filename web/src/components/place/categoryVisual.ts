// 카테고리별 색·아이콘·이름. 카카오 카테고리 코드(FD6/CE7/AT4/CT1/AD5)는 직접 매핑하고,
// 구글은 코드가 영문 타입 문자열(예: "ramen_restaurant")이라 텍스트로 추정한다.
// 색은 반드시 tokens.ts의 color.category.*(web/src/styles/tokens.css --color-category-*)를 쓴다.
// 아이콘은 lucide-react(감독 수정 발주 9번 — 이모지 대신 아이콘으로 통일).
// place/·results/ 두 역할군에서 같이 쓰는 내부 도우미라 컴포넌트로 등록하지 않는다.

import { BedDouble, Coffee, Landmark, MapPin, Theater, Utensils, type LucideIcon } from 'lucide-react'
import { readableColor } from './contrastColor'

export interface CategoryVisual {
  colorVar: string
  /** 글자로 쓸 때만 이 값을 쓴다(감독 수정 발주 10번 — 대비 4.5 이상으로 보정된 값). */
  textColorVar: string
  icon: LucideIcon
  label: string
}

const KAKAO_MAP: Record<string, CategoryVisual> = {
  FD6: { colorVar: 'var(--color-category-restaurant)', textColorVar: readableColor.categoryRestaurant, icon: Utensils, label: '음식점' },
  CE7: { colorVar: 'var(--color-category-cafe)', textColorVar: readableColor.categoryCafe, icon: Coffee, label: '카페' },
  AT4: { colorVar: 'var(--color-category-attraction)', textColorVar: readableColor.categoryAttraction, icon: Landmark, label: '관광명소' },
  CT1: { colorVar: 'var(--color-category-culture)', textColorVar: readableColor.categoryCulture, icon: Theater, label: '문화시설' },
  AD5: { colorVar: 'var(--color-category-lodging)', textColorVar: readableColor.categoryLodging, icon: BedDouble, label: '숙박' },
}

const DEFAULT_VISUAL: CategoryVisual = {
  colorVar: 'var(--color-category-default)',
  textColorVar: readableColor.categoryDefault,
  icon: MapPin,
  label: '기타',
}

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

/** 가장 구체적인 분류 한 단계만(감독 수정 발주 4·7번 — "음식점 > 아시아음식 > ... > 베트남 음식" 대신
 * "베트남 음식"만). 카카오 categoryPath는 일반→구체 순이라 마지막이 구체 분류지만, 구글 타입 배열은
 * 반대로 구체→일반 순이라(예: ["ramen_restaurant",...,"food","establishment"]) 첫 번째가 구체 분류다
 * — provider로 방향을 가른다. categoryPath가 없으면 detailCategory나 categoryName으로 대신한다. */
export function lastCategorySegment(place: {
  categoryPath?: string[] | null
  detailCategory?: string | null
  categoryName?: string | null
  provider?: string | null
}): string {
  if (place.categoryPath && place.categoryPath.length > 0) {
    const raw = place.provider === 'google' ? place.categoryPath[0] : place.categoryPath[place.categoryPath.length - 1]
    return place.provider === 'google' ? raw.replace(/_/g, ' ') : raw
  }
  if (place.detailCategory) return place.detailCategory.replace(/_/g, ' ')
  if (place.categoryName) {
    const parts = place.categoryName.split('>').map((p) => p.trim())
    const raw = place.provider === 'google' ? parts[0] : parts[parts.length - 1]
    return place.provider === 'google' ? raw.replace(/_/g, ' ') : raw
  }
  return ''
}
