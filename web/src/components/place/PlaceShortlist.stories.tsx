import type { Meta, StoryObj } from '@storybook/react-vite'
import { PlaceShortlist } from './PlaceShortlist'
import routeData from '@fixtures/search-response.route.json'

const liked = routeData.response.places.slice(0, 3)

const meta: Meta<typeof PlaceShortlist> = {
  title: '장소/PlaceShortlist',
  component: PlaceShortlist,
  parameters: { layout: 'centered' },
  args: { onChoose: () => {}, onBackToDeck: () => {} },
}
export default meta
type Story = StoryObj<typeof PlaceShortlist>

export const 찜여러곳: Story = { args: { places: liked } }
export const 찜한곳없음: Story = { args: { places: [] } }
