// 가이드 보기(앱 안 화면). sections·tips·warnings(.claude/skills/map-search/references/guide-schema.md).
// 리뷰 근거는 원문+번역을 같이 보여준다. placeIds는 places 배열에서 찾아 이름·지도 링크를 붙인다.

import { Lightbulb, TriangleAlert } from 'lucide-react'
import { PlaceMapLink } from '@/components/place/PlaceMapLink'
import { textRoleStyle } from '@/components/place/textRole'
import { Button } from '@/components/foundation/button'
import { cn } from '@/lib/utils'
import type { GuideSchema, Place } from '@/lib/api/types'

export interface GuideViewProps {
  guide: GuideSchema
  places: Place[]
  onClose?: () => void
  className?: string
}

export function GuideView({ guide, places, onClose, className }: GuideViewProps) {
  const placesById = new Map(places.map((p) => [p.id, p]))

  return (
    <div className={cn('flex w-full flex-col gap-4', className)}>
      <div className="flex items-center justify-between">
        <b style={{ ...textRoleStyle('h3'), color: 'var(--color-label-primary)' }}>여행 가이드</b>
        {onClose ? (
          <Button variant="ghost" size="sm" onClick={onClose}>
            닫기
          </Button>
        ) : null}
      </div>

      {guide.sections.map((section) => (
        <section
          key={section.id}
          className="flex flex-col gap-2 rounded-[var(--radius-card)] border p-3"
          style={{ borderColor: 'var(--color-separator)', backgroundColor: 'var(--color-background-tertiary)' }}
        >
          <div className="flex items-center gap-2">
            <span aria-hidden="true">{section.icon}</span>
            <b style={{ ...textRoleStyle('body'), color: 'var(--color-label-primary)' }}>{section.title}</b>
          </div>
          <p style={{ ...textRoleStyle('annotation'), color: 'var(--color-label-secondary)' }}>{section.description}</p>
          <p style={{ ...textRoleStyle('caption'), color: 'var(--color-label-tertiary)' }}>{section.reason}</p>

          <div className="flex flex-wrap gap-2">
            {section.placeIds.map((placeId) => {
              const place = placesById.get(placeId)
              if (!place) return null
              return <PlaceMapLink key={placeId} placeUrl={place.placeUrl} provider={place.provider} />
            })}
          </div>

          {section.evidence.length > 0 ? (
            <ul className="flex flex-col gap-2 border-t pt-2" style={{ borderColor: 'var(--color-separator)' }}>
              {section.evidence.map((ev, i) => (
                <li key={`${ev.placeId}-${i}`} className="flex flex-col gap-0.5">
                  <span style={{ ...textRoleStyle('caption'), color: 'var(--color-label-secondary)' }}>
                    {'★'.repeat(Math.round(ev.rating))} {ev.placeName} · {ev.author}
                  </span>
                  <p style={{ ...textRoleStyle('annotation'), color: 'var(--color-label-primary)' }}>{ev.translatedText || ev.text}</p>
                  {ev.translatedText && ev.translatedText !== ev.text ? (
                    <p style={{ ...textRoleStyle('caption'), color: 'var(--color-label-tertiary)' }}>원문: {ev.text}</p>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ))}

      {guide.tips.length > 0 ? (
        <section className="flex flex-col gap-1.5 rounded-[var(--radius-card)] border p-3" style={{ borderColor: 'var(--color-separator)' }}>
          <b className="flex items-center gap-1" style={{ ...textRoleStyle('annotation'), color: 'var(--color-label-primary)' }}>
            <Lightbulb className="size-3.5" aria-hidden="true" /> 팁
          </b>
          <ul className="flex flex-col gap-1">
            {guide.tips.map((tip, i) => (
              <li key={i} style={{ ...textRoleStyle('annotation'), color: 'var(--color-label-secondary)' }}>
                · {tip}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {guide.warnings.length > 0 ? (
        <section
          className="flex flex-col gap-1.5 rounded-[var(--radius-card)] border p-3"
          style={{ borderColor: 'var(--color-condition-partial-border)', backgroundColor: 'var(--color-condition-partial-bg)' }}
        >
          <b className="flex items-center gap-1" style={{ ...textRoleStyle('annotation'), color: 'var(--color-condition-partial-text)' }}>
            <TriangleAlert className="size-3.5" aria-hidden="true" /> 주의
          </b>
          <ul className="flex flex-col gap-1">
            {guide.warnings.map((warning, i) => (
              <li key={i} style={{ ...textRoleStyle('annotation'), color: 'var(--color-condition-partial-text)' }}>
                {warning.placeName} · {warning.text}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  )
}
