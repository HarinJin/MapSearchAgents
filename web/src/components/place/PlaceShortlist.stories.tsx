import type { Meta, StoryObj } from '@storybook/react-vite'
import { PlaceShortlist } from './PlaceShortlist'
import routeData from '@fixtures/search-response.route.json'
import type { Place } from '@/lib/api/types'

// fixtures JSON의 provider는 string으로 추론된다(리터럴 유니언 아님) — Place로 다시 좁힌다.
const liked = routeData.response.places.slice(0, 3) as unknown as Place[]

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
