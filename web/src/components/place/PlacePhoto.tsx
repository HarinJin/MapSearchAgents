// 장소 사진. 구글 사진(가이드 보강 후)만 실제 이미지가 있고, 카카오는 애초에 사진이 없다.
// 감독 수정 발주 4번: 사진이 없으면(카카오) 카드 절반을 차지하는 빈 네모 대신, 아이콘 + 분류명
// (마지막 단계만) 머리띠(56px)로 접는다. 구글 사진이 있는데 불러오기 실패(429·404)했을 때만
// 기존처럼 넓은 자리에 자리 표시를 그린다(원래도 사진이 있을 자리이니 레이아웃을 다시 접지 않는다).
// 백엔드 대리 주소(/api/photo?ref=&w=)에만 400/800 srcset을 만든다(README 변경 16, 8절 7번 — 키 노출 금지).

import * as React from 'react'
import { cn } from '@/lib/utils'
import { resolveCategoryVisual, lastCategorySegment } from './categoryVisual'

export interface PlacePhotoProps {
  photoUrl: string | null
  categoryCode?: string | null
  categoryName?: string | null
  categoryGroupName?: string | null
  categoryPath?: string[] | null
  detailCategory?: string | null
  provider?: string | null
  alt: string
  className?: string
}

function buildSrcSet(photoUrl: string): string | undefined {
  try {
    const url = new URL(photoUrl, 'https://internal.local')
    if (!url.pathname.startsWith('/api/photo')) return undefined
    const u400 = new URL(url.toString())
    u400.searchParams.set('w', '400')
    const u800 = new URL(url.toString())
    u800.searchParams.set('w', '800')
    return `${u400.pathname}${u400.search} 400w, ${u800.pathname}${u800.search} 800w`
  } catch {
    return undefined
  }
}

export function PlacePhoto({ photoUrl, categoryCode, categoryName, categoryGroupName, categoryPath, detailCategory, provider, alt, className }: PlacePhotoProps) {
  const [failed, setFailed] = React.useState(false)
  const visual = resolveCategoryVisual({ categoryCode, categoryName, categoryGroupName })
  const label = lastCategorySegment({ categoryPath, detailCategory, categoryName, provider }) || visual.label
  const Icon = visual.icon

  // 카카오 등 애초에 사진이 없는 장소: 56px짜리 분류 머리띠.
  if (!photoUrl) {
    return (
      <div
        className={cn('flex shrink-0 items-center gap-2 rounded-photo px-3 py-4', className)}
        style={{ backgroundColor: `color-mix(in srgb, ${visual.colorVar} 14%, var(--color-background-tertiary))` }}
      >
        <Icon className="size-6 shrink-0" style={{ color: visual.textColorVar }} aria-hidden="true" />
        <span className="truncate text-footnote font-medium" style={{ color: visual.textColorVar }}>
          {label}
        </span>
      </div>
    )
  }

  // 사진이 있어야 하는 장소(구글): 불러오기 실패해도 사진 자리 크기는 그대로 두고 자리 표시만 바꾼다.
  return (
    <div className={cn('relative flex items-center justify-center overflow-hidden rounded-photo', className)}>
      {failed ? (
        <div
          className="flex h-full w-full flex-col items-center justify-center gap-1"
          style={{ backgroundColor: 'var(--color-fill-tertiary)', color: visual.textColorVar }}
        >
          <Icon className="size-7" aria-hidden="true" />
          <span className="text-caption2">{label}</span>
        </div>
      ) : (
        <img
          src={photoUrl}
          srcSet={buildSrcSet(photoUrl)}
          sizes="(min-width: 1024px) 320px, 290px"
          alt={alt}
          loading="lazy"
          className="h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
      )}
      <span
        className="absolute left-2 top-2 flex items-center gap-1 rounded-chip border px-2 py-0.5 text-caption2 font-semibold"
        style={{ backgroundColor: 'var(--color-background-tertiary)', borderColor: 'var(--color-separator)', color: visual.textColorVar }}
      >
        <Icon className="size-3" aria-hidden="true" /> {categoryGroupName || label}
      </span>
    </div>
  )
}
