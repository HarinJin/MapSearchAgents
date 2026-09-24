import type { Meta, StoryObj } from '@storybook/react-vite'
import { ResultsStaleVeil } from './ResultsStaleVeil'
import { formatRelativeTime } from '@/lib/format'

const meta: Meta<typeof ResultsStaleVeil> = {
  title: '결과/ResultsStaleVeil',
  component: ResultsStaleVeil,
  parameters: { layout: 'centered' },
  args: { onResend: () => {} },
  render: (args) => (
    <div className="w-80">
      <ResultsStaleVeil {...args} />
    </div>
  ),
}
export default meta
type Story = StoryObj<typeof ResultsStaleVeil>

export const 세시간전_기록에서펼침: Story = { args: { relativeTime: formatRelativeTime(Date.now() - 3 * 60 * 60 * 1000) } }
export const 방금전: Story = { args: { relativeTime: formatRelativeTime(Date.now()) } }
