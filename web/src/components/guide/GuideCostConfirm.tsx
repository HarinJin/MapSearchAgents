// 가이드 비용 확인. POST /api/guide {confirm:false} 응답(placesCount·estimatedCost)을 먼저 보여주고
// 확인을 받는다(발주서 8절 3번, README 4-2-1). 호출은 화면(상위)이 한다.

import { Button } from '@/components/foundation/button'
import { textRoleStyle } from '@/components/place/textRole'
import { cn } from '@/lib/utils'

export interface GuideCostConfirmProps {
  placesCount: number
  estimatedCost: number
  onConfirm: () => void
  onCancel: () => void
  loading?: boolean
  className?: string
}

export function GuideCostConfirm({ placesCount, estimatedCost, onConfirm, onCancel, loading, className }: GuideCostConfirmProps) {
  return (
    <div
      className={cn('flex w-full flex-col gap-2 rounded-[var(--radius-card)] border p-3', className)}
      style={{ borderColor: 'var(--color-separator)', backgroundColor: 'var(--color-background-tertiary)', boxShadow: 'var(--shadow-elevation2)' }}
    >
      <b style={{ ...textRoleStyle('body'), color: 'var(--color-label-primary)' }}>여행 가이드를 만들까요?</b>
      <p style={{ ...textRoleStyle('annotation'), color: 'var(--color-label-secondary)' }}>
        {placesCount}곳 × 리뷰 수집 = 약 ${estimatedCost.toFixed(2)}. 3~4분 정도 걸려요.
      </p>
      <div className="flex gap-2">
        <Button onClick={onConfirm} disabled={loading}>
          {loading ? '시작하는 중…' : '확인하고 시작'}
        </Button>
        <Button variant="ghost" onClick={onCancel} disabled={loading}>
          취소
        </Button>
      </div>
    </div>
  )
}
