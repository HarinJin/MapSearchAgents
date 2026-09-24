// 가이드 진행 표시. 경과 시간·현재 단계 문구·n/10만 보여준다 — 가짜 진행률(퍼센트 막대)은 쓰지
// 않는다(발주서 6절 2번). 리뷰 수집(guide.collect)만 실제 done/total이 있어 그때만 막대를 그린다.

import { textRoleStyle } from '@/components/place/textRole'
import { cn } from '@/lib/utils'
import type { StageProgress } from '@/lib/api/types'

export interface GuideProgressProps {
  stage: 'collect' | 'write' | 'page'
  message?: string
  progress?: StageProgress
  elapsedSeconds: number
  estimatedSeconds?: number
  error?: { stage: string; message: string; recoverable: boolean } | null
  className?: string
}

const STAGE_LABEL: Record<GuideProgressProps['stage'], string> = {
  collect: '리뷰 모으는 중',
  write: '가이드를 적는 중',
  page: '보기 좋게 정리하는 중',
}

export function GuideProgress({ stage, message, progress, elapsedSeconds, estimatedSeconds, error, className }: GuideProgressProps) {
  return (
    <div
      className={cn('flex w-full flex-col gap-2 rounded-[var(--radius-card)] border p-3', className)}
      style={{ borderColor: 'var(--color-separator)', backgroundColor: 'var(--color-background-tertiary)' }}
    >
      <div className="flex items-center justify-between">
        <b style={{ ...textRoleStyle('annotation'), color: 'var(--color-label-primary)' }}>{message ?? STAGE_LABEL[stage]}</b>
        <span style={{ ...textRoleStyle('caption'), color: 'var(--color-label-tertiary)' }}>
          {elapsedSeconds}초 경과{estimatedSeconds ? ` · 약 ${estimatedSeconds}초 예상` : ''}
        </span>
      </div>

      {progress ? (
        <div className="flex items-center gap-2">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full" style={{ backgroundColor: 'var(--color-fill-secondary)' }}>
            <div
              className="h-full rounded-full"
              style={{ width: `${(progress.done / Math.max(1, progress.total)) * 100}%`, backgroundColor: 'var(--color-system-blue)' }}
            />
          </div>
          <span style={{ ...textRoleStyle('caption'), color: 'var(--color-label-secondary)' }}>
            {progress.done}/{progress.total}
          </span>
        </div>
      ) : null}

      {error ? (
        <p style={{ ...textRoleStyle('annotation'), color: 'var(--color-system-red)' }}>
          ⚠️ {error.message}
          {error.recoverable ? ' (지금까지 모은 내용은 그대로 남아요)' : ''}
        </p>
      ) : null}
    </div>
  )
}
