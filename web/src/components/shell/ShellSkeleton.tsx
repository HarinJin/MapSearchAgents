import { Skeleton } from '@/components/foundation/skeleton'
import { cn } from '@/lib/utils'

// 발주서 5절 shell. 와이어프레임 5절 상태 슬롯 표 — DeckSlot 기다릴 때("카드 모양 뼈대 1장"),
// UnderstoodSlot 기다릴 때("뼈대 줄")에 쓴다. 가짜 진행률 대신 모양만 미리 잡아 화면이 튀지 않게 한다
// (발주서 6절 3번).
export type ShellSkeletonVariant = 'card' | 'pill' | 'lines'

export interface ShellSkeletonProps {
  variant: ShellSkeletonVariant
  /** variant="lines"일 때 줄 수. 기본 3. */
  lineCount?: number
  className?: string
}

function CardSkeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'flex w-[var(--size-card-w-sm)] flex-col gap-s rounded-card border border-border bg-background-tertiary p-m shadow-elevation2',
        'md:w-[var(--size-card-w)]',
        className,
      )}
      style={{ height: 'var(--size-card-h-sm)' }}
    >
      <Skeleton className="rounded-photo" style={{ height: '42%' }} />
      <Skeleton className="h-5 w-2/3" />
      <Skeleton className="h-3 w-1/2" />
      <Skeleton className="h-3 w-full" />
      <Skeleton className="mt-auto h-4 w-1/3" />
    </div>
  )
}

function PillSkeleton({ className }: { className?: string }) {
  return <Skeleton className={cn('h-8 w-64 rounded-chip', className)} />
}

function LinesSkeleton({ lineCount = 3, className }: { lineCount?: number; className?: string }) {
  return (
    <div className={cn('flex flex-col gap-xs', className)}>
      {Array.from({ length: lineCount }, (_, i) => (
        <Skeleton key={i} className={cn('h-3', i === lineCount - 1 ? 'w-2/3' : 'w-full')} />
      ))}
    </div>
  )
}

export function ShellSkeleton({ variant, lineCount, className }: ShellSkeletonProps) {
  if (variant === 'card') return <CardSkeleton className={className} />
  if (variant === 'pill') return <PillSkeleton className={className} />
  return <LinesSkeleton lineCount={lineCount} className={className} />
}
