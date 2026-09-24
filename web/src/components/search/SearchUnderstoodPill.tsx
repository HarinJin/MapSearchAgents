import type { PlanCondition, UnderstoodData } from '@/lib/api/types'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/foundation/popover'
import { HIT_AREA_BEFORE } from '@/components/foundation/hit-area'
import { ShellSkeleton } from '@/components/shell/ShellSkeleton'
import { cn } from '@/lib/utils'

// 발주서 5절 search / 3-2 "이해 카드". 위 가운데 한 줄로 "이렇게 이해했어요"를 보여주고,
// 누르면 조건 목록(반영 ✓ / 확인 필요 ?)이 펼쳐진다(와이어프레임 3절 UnderstoodSlot).
// action별로 모양이 다르다: search=검색 계획, refine=좁히기 조건, clarify=되묻는 중임을 알림
// (실제 선택지 UI는 SearchClarifyCard가 DeckSlot에 따로 그린다 — 이 부품은 상태만 알린다).
export interface SearchUnderstoodPillProps {
  understood: UnderstoodData | null
  /** understand 단계가 아직 working일 때 — 뼈대 줄을 보여준다. */
  loading?: boolean
  className?: string
}

function conditionIcon(c: PlanCondition): string {
  return c.searchable === false ? '?' : '✓'
}

function summaryOf(u: UnderstoodData): string {
  if (u.action === 'search') return u.plan.query
  if (u.action === 'refine') return '조건을 좁혀서 다시 찾는 중'
  return u.clarify.question
}

export function SearchUnderstoodPill({ understood, loading = false, className }: SearchUnderstoodPillProps) {
  if (loading) return <ShellSkeleton variant="pill" className={className} />
  if (!understood) return null

  if (understood.action === 'clarify') {
    return (
      <div
        className={cn(
          'pointer-events-auto flex max-w-full items-center gap-s rounded-chip border border-[var(--material-regular-border)] bg-[var(--material-regular-background)] px-m py-s text-sm shadow-elevation1 backdrop-blur-[var(--material-regular-blur)]',
          className,
        )}
      >
        <span className="shrink-0 text-caption1 font-bold text-text-secondary">여쭤볼게요</span>
        <span className="min-w-0 truncate">{understood.clarify.question}</span>
      </div>
    )
  }

  const conditions = understood.conditions
  const unknownCount = conditions.filter((c) => c.searchable === false).length
  const label = understood.action === 'search' ? '이렇게 이해했어요' : '좁혀서 찾는 중'

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            // 검수 지적(2026-09-25) 9번 — 보이는 높이(38px 안팎)는 그대로, 눌림 영역만 44px로.
            'relative pointer-events-auto flex max-w-full items-center gap-s rounded-chip border border-[var(--material-regular-border)] bg-[var(--material-regular-background)] px-m py-s text-sm shadow-elevation1 backdrop-blur-[var(--material-regular-blur)] transition-colors hover:bg-[var(--material-thick-background)]',
            HIT_AREA_BEFORE,
            className,
          )}
        >
          <span className="shrink-0 text-caption1 font-bold text-text-secondary">{label}</span>
          <span className="min-w-0 truncate">{summaryOf(understood)}</span>
          {unknownCount > 0 && (
            <span className="shrink-0 rounded-chip bg-condition-unknown-bg px-s py-0.5 text-caption2 text-condition-unknown-text">
              확인 필요 {unknownCount}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent align="center" className="w-80">
        <ul className="flex flex-col gap-s">
          {conditions.map((c, i) => (
            <li key={c.id ?? i} className="flex items-start gap-s text-sm">
              <span
                className={cn(
                  'mt-0.5 shrink-0 font-bold',
                  c.searchable === false ? 'text-condition-unknown-text' : 'text-condition-met-text',
                )}
              >
                {conditionIcon(c)}
              </span>
              <div className="min-w-0">
                <div>{c.label}</div>
                {c.reason && <div className="text-caption1 text-text-secondary">{c.reason}</div>}
              </div>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  )
}
