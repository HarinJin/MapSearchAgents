import type { Meta, StoryObj } from '@storybook/react-vite'
import { GuideView } from './GuideView'
import guideData from '@fixtures/guide-data.shibuya-ramen.json'
import type { Place } from '@/lib/api/types'

// fixtures JSON의 provider는 string으로 추론된다(리터럴 유니언 아님) — Place로 다시 좁힌다.
const guidePlaces = guideData.places as unknown as Place[]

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

export const 시부야라멘가이드: Story = { args: { guide: guideData.guide, places: guidePlaces, onClose: () => {} } }
