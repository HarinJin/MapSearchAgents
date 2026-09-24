import type { Meta, StoryObj } from '@storybook/react-vite'

import { ScrollArea } from './scroll-area'

const meta = {
  title: 'foundation/ScrollArea',
  component: ScrollArea,
  parameters: { layout: 'padded' },
} satisfies Meta<typeof ScrollArea>

export default meta
type Story = StoryObj<typeof meta>

/** ResultsListPanel의 목록 본문, HistoryPanel의 기록 목록이 이 위에서 스크롤한다. */
export const Default: Story = {
  render: () => (
    <ScrollArea className="h-64 w-72 rounded-panel border border-border bg-background-tertiary p-m">
      <div className="flex flex-col gap-s">
        {Array.from({ length: 12 }, (_, i) => (
          <div key={i} className="rounded-sm bg-background-secondary px-m py-s text-sm">
            결과 {i + 1}곳
          </div>
        ))}
      </div>
    </ScrollArea>
  ),
}
