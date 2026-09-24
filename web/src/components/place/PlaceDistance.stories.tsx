import type { Meta, StoryObj } from '@storybook/react-vite'
import { PlaceDistance } from './PlaceDistance'
import routeData from '@fixtures/search-response.route.json'
import kidsData from '@fixtures/search-response.kids.json'

const routePlace = routeData.response.places[1] // 강정이넘치는집 청담점, distanceFromStart 있음
const radiusPlace = kidsData.response.places[0]

const meta: Meta<typeof PlaceDistance> = {
  title: '장소/PlaceDistance',
  component: PlaceDistance,
  parameters: { layout: 'centered' },
}
export default meta
type Story = StoryObj<typeof PlaceDistance>

export const 반경검색: Story = {
  args: { place: radiusPlace },
}

export const 경로검색: Story = {
  args: { place: routePlace, routeInfo: { distanceFromStart: routePlace.distanceFromStart, _deviationM: 42 } },
}

export const 실거리도보: Story = {
  args: { place: { travelDistance: 480, travelDuration: 360, travelMode: 'walking' } },
}

export const 직선거리표시: Story = {
  args: { place: { distance: 400 }, distanceMethod: 'straight-line' },
}
