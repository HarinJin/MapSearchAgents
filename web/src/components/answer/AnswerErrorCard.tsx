import { AlertTriangle } from 'lucide-react'

import type { ErrorData, StageName } from '@/lib/api/types'
import { Badge } from '@/components/foundation/badge'
import { Button } from '@/components/foundation/button'
import { cn } from '@/lib/utils'

// 발주서 5절 answer / 3-2 "오류 카드". stage별 실패 문구 + 다시 시도, recoverable/fallback 표시
// (README 4-2 error 이벤트, 8절 6번 — 캐릭터·안내 문구는 실제 기능과 맞춘다).
// 실패해도 남은 칸은 계속 산다(발주서 6절 7번) — 이 카드는 실패한 그 칸에만 나타난다.
export interface AnswerErrorCardProps {
  error: ErrorData
  /** recoverable이어도 다시 시도할 수 있으면 넘긴다(예: 같은 질문 재전송). */
  onRetry?: () => void
  className?: string
}

const STAGE_FAIL_LABEL: Record<StageName, string> = {
  understand: '질문을 이해하는 데 실패했어요',
  search: '장소를 찾는 데 실패했어요',
  route: '경로를 그리는 데 실패했어요',
  verify: '조건을 확인하고 답변을 쓰는 데 실패했어요',
  recommend: '추천을 만드는 데 실패했어요',
  'guide.collect': '리뷰를 모으는 데 실패했어요',
  'guide.write': '가이드를 쓰는 데 실패했어요',
  'guide.page': '가이드 페이지를 만드는 데 실패했어요',
  reviews: '리뷰 근거를 찾는 데 실패했어요',
}

const FALLBACK_NOTE: Record<NonNullable<ErrorData['fallback']>, string> = {
  template: '대신 정해진 문구로 답변을 채웠어요. 결과 목록은 그대로 확인할 수 있어요.',
  regex: '해석 AI 대신 간단한 규칙으로 질문을 처리했어요.',
}

export function AnswerErrorCard({ error, onRetry, className }: AnswerErrorCardProps) {
  return (
    <div
      role="alert"
      className={cn(
        'flex w-full max-w-[var(--size-card-w-sm)] flex-col gap-s rounded-card border border-condition-unmet-border bg-condition-unmet-bg p-m text-condition-unmet-text md:max-w-[var(--size-card-w)]',
        className,
      )}
    >
      <div className="flex items-center gap-s">
        <AlertTriangle className="size-5 shrink-0" />
        <span className="text-title3">{STAGE_FAIL_LABEL[error.stage]}</span>
      </div>
      <p className="text-body">{error.message}</p>
      {error.fallback && <p className="text-footnote">{FALLBACK_NOTE[error.fallback]}</p>}
      <div className="flex items-center gap-s">
        <Badge variant={error.recoverable ? 'condition-partial' : 'condition-unmet'}>
          {error.recoverable ? '다른 결과는 정상' : '이 턴은 다시 물어봐야 해요'}
        </Badge>
        {onRetry && (
          <Button size="sm" variant="text" onClick={onRetry} className="ml-auto">
            다시 시도
          </Button>
        )}
      </div>
    </div>
  )
}
