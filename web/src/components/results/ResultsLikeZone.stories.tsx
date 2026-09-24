import type { Meta, StoryObj } from '@storybook/react-vite'
import { ResultsLikeZone } from './ResultsLikeZone'
import routeData from '@fixtures/search-response.route.json'

const places = routeData.response.places.slice(0, 4).map((p) => ({ id: p.id, displayName: p.displayName }))

const meta: Meta<typeof ResultsLikeZone> = {
  title: '결과/ResultsLikeZone',
  component: ResultsLikeZone,
  parameters: { layout: 'centered' },
  args: { onChoose: () => {} },
  render: (args) => (
    <div className="w-80">
      <ResultsLikeZone {...args} />
    </div>
  ),
}
export default meta
type Story = StoryObj<typeof ResultsLikeZone>

export const 비었음: Story = { args: { places: [] } }
export const 찜한곳여러개: Story = { args: { places } }
export const 찜한곳한개: Story = { args: { places: places.slice(0, 1) } }
