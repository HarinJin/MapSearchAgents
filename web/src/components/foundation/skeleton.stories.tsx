import type { Meta, StoryObj } from '@storybook/react-vite'

import { Skeleton } from './skeleton'

const meta = {
  title: 'foundation/Skeleton',
  component: Skeleton,
  parameters: { layout: 'padded' },
} satisfies Meta<typeof Skeleton>

export default meta
type Story = StoryObj<typeof meta>

/** ShellSkeleton(기다림 상태의 카드 뼈대)이 이 조각들로 만들어진다. */
export const CardShape: Story = {
  render: () => (
    <div className="flex w-[var(--size-card-w)] flex-col gap-s rounded-card border border-border bg-background-tertiary p-m">
      <Skeleton className="h-32 w-full rounded-photo" />
      <Skeleton className="h-5 w-2/3" />
      <Skeleton className="h-3 w-1/2" />
      <Skeleton className="h-3 w-full" />
      <Skeleton className="h-3 w-4/5" />
    </div>
  ),
}

export const TextLines: Story = {
  render: () => (
    <div className="flex w-64 flex-col gap-xs">
      <Skeleton className="h-3 w-full" />
      <Skeleton className="h-3 w-5/6" />
      <Skeleton className="h-3 w-2/3" />
    </div>
  ),
}
