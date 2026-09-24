import type { Meta, StoryObj } from '@storybook/react-vite'
import { GuideCostConfirm } from './GuideCostConfirm'
import guideEventsData from '@fixtures/guide-events.recorded.json'

const preview = guideEventsData.guidePreview

const meta: Meta<typeof GuideCostConfirm> = {
  title: '가이드/GuideCostConfirm',
  component: GuideCostConfirm,
  parameters: { layout: 'centered' },
  args: { onConfirm: () => {}, onCancel: () => {} },
  render: (args) => (
    <div className="w-80">
      <GuideCostConfirm {...args} />
    </div>
  ),
}
export default meta
type Story = StoryObj<typeof GuideCostConfirm>

export const 기본: Story = { args: { placesCount: preview.placesCount, estimatedCost: preview.estimatedCost } }
export const 시작하는중: Story = { args: { placesCount: preview.placesCount, estimatedCost: preview.estimatedCost, loading: true } }
