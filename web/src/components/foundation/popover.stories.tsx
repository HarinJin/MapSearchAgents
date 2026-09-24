import type { Meta, StoryObj } from '@storybook/react-vite'

import { Button } from './button'
import { Popover, PopoverContent, PopoverDescription, PopoverTitle, PopoverTrigger } from './popover'

const meta = {
  title: 'foundation/Popover',
  component: Popover,
  parameters: { layout: 'padded' },
} satisfies Meta<typeof Popover>

export default meta
type Story = StoryObj<typeof meta>

/** SearchUnderstoodPill을 누르면 펼치는 조건 목록에 쓰는 유리 패널(material.regular). */
export const Default: Story = {
  render: () => (
    <Popover defaultOpen>
      <PopoverTrigger asChild>
        <Button variant="glass">이렇게 이해했어요 · 강남→판교 길 1.5km 안 음식점</Button>
      </PopoverTrigger>
      <PopoverContent>
        <PopoverTitle>조건</PopoverTitle>
        <PopoverDescription>✓ 강남에서 판교 가는 경로상 음식점 · ? 점심 식사에 적합한 곳</PopoverDescription>
      </PopoverContent>
    </Popover>
  ),
}
