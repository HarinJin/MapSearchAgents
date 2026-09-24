import type { Meta, StoryObj } from '@storybook/react-vite'

import { ShellSkeleton } from './ShellSkeleton'

const meta = {
  title: 'shell/ShellSkeleton',
  component: ShellSkeleton,
  parameters: { layout: 'padded' },
} satisfies Meta<typeof ShellSkeleton>

export default meta
type Story = StoryObj<typeof meta>

/** DeckSlot 기다릴 때(와이어프레임 5절) — 카드 모양 뼈대 1장. */
export const Card: Story = {
  args: { variant: 'card' },
}

/** UnderstoodSlot 기다릴 때 — "이렇게 이해했어요" 자리의 뼈대 줄. */
export const Pill: Story = {
  args: { variant: 'pill' },
}

export const Lines: Story = {
  args: { variant: 'lines', lineCount: 4 },
}
