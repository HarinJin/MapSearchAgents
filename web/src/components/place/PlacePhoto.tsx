// 장소 사진. 구글 사진(가이드 보강 후)만 실제 이미지, 카카오는 유형 그림(발주서 3-3).
// 백엔드 대리 주소(/api/photo?ref=&w=)에만 400/800 srcset을 만든다(README 변경 16, 8절 7번 — 키 노출 금지).
// 하루 한도 초과(429)·없는 사진(404)이면 onError로 자리 표시로 바뀐다.

import * as React from 'react'
import { cn } from '@/lib/utils'
import { resolveCategoryVisual } from './categoryVisual'

export interface PlacePhotoProps {
  photoUrl: string | null
  categoryCode?: string | null
  categoryName?: string | null
  categoryGroupName?: string | null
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

export function PlacePhoto({ photoUrl, categoryCode, categoryName, categoryGroupName, alt, className }: PlacePhotoProps) {
  const [failed, setFailed] = React.useState(false)
  const visual = resolveCategoryVisual({ categoryCode, categoryName, categoryGroupName })
  const showPlaceholder = !photoUrl || failed

  return (
    <div
      className={cn('relative flex items-center justify-center overflow-hidden rounded-[var(--radius-photo)]', className)}
      style={{ backgroundColor: showPlaceholder ? 'var(--color-fill-tertiary)' : undefined }}
    >
      {showPlaceholder ? (
        <div className="flex flex-col items-center gap-1" style={{ color: visual.colorVar }}>
          <span className="text-2xl" aria-hidden="true">
            {visual.emoji}
          </span>
          <span style={textCaption}>{visual.label}</span>
        </div>
      ) : (
        <img
          src={photoUrl ?? undefined}
          srcSet={photoUrl ? buildSrcSet(photoUrl) : undefined}
          sizes="(min-width: 1024px) 320px, 290px"
          alt={alt}
          loading="lazy"
          className="h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
      )}
      <span
        className="absolute left-2 top-2 rounded-[var(--radius-chip)] border px-2 py-0.5 font-semibold"
        style={{
          ...textCaption,
          backgroundColor: 'var(--color-background-tertiary)',
          borderColor: 'var(--color-separator)',
          color: visual.colorVar,
        }}
      >
        {visual.emoji} {categoryGroupName || categoryName || visual.label}
      </span>
    </div>
  )
}

const textCaption: React.CSSProperties = {
  fontSize: 'var(--type-caption2-size)',
  lineHeight: 'var(--type-caption2-line-height)',
}
