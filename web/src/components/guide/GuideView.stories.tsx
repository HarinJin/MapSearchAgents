import type { Meta, StoryObj } from '@storybook/react-vite'
import { GuideView } from './GuideView'
import guideData from '@fixtures/guide-data.shibuya-ramen.json'

const meta: Meta<typeof GuideView> = {
  title: '가이드/GuideView',
  component: GuideView,
  parameters: { layout: 'padded' },
  render: (args) => (
    <div style={{ width: 'var(--size-dock-w)' }}>
      <GuideView {...args} />
    </div>
  ),
}
export default meta
type Story = StoryObj<typeof GuideView>

export const 시부야라멘가이드: Story = { args: { guide: guideData.guide, places: guideData.places, onClose: () => {} } }
