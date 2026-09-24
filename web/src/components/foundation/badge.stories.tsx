import type { Meta, StoryObj } from '@storybook/react-vite'

import { Badge } from './badge'

const meta = {
  title: 'foundation/Badge',
  component: Badge,
  parameters: { layout: 'padded' },
} satisfies Meta<typeof Badge>

export default meta
type Story = StoryObj<typeof meta>

/** AnswerConditionBadge(발주서 3-2)가 쓰는 4상태. tokens.ts color.condition. */
export const ConditionStates: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-s">
      <Badge variant="condition-met">충족</Badge>
      <Badge variant="condition-partial">부분 충족</Badge>
      <Badge variant="condition-unknown">확인 필요</Badge>
      <Badge variant="condition-unmet">불충족</Badge>
    </div>
  ),
}

/** 지도 위 유리 칩(에코 칩 등)에 쓰는 재질. */
export const Glass: Story = {
  render: () => (
    <div className="flex items-center gap-s rounded-panel bg-background-secondary p-m">
      <Badge variant="glass">📍 강남</Badge>
      <Badge variant="glass">↝ 가는 길에</Badge>
      <Badge variant="glass">🍚 점심</Badge>
    </div>
  ),
}

export const Basic: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-s">
      <Badge>기본</Badge>
      <Badge variant="secondary">보조</Badge>
      <Badge variant="outline">외곽선</Badge>
      <Badge variant="destructive">경고</Badge>
    </div>
  ),
}
