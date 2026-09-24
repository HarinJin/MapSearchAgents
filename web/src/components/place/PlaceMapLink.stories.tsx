import type { Meta, StoryObj } from '@storybook/react-vite'
import { PlaceMapLink } from './PlaceMapLink'
import routeData from '@fixtures/search-response.route.json'
import guideData from '@fixtures/guide-data.shibuya-ramen.json'

const kakaoPlace = routeData.response.places[0]
const googlePlace = guideData.places[0]

const meta: Meta<typeof PlaceMapLink> = {
  title: '장소/PlaceMapLink',
  component: PlaceMapLink,
  parameters: { layout: 'centered' },
}
export default meta
type Story = StoryObj<typeof PlaceMapLink>

export const 카카오맵: Story = { args: { placeUrl: kakaoPlace.placeUrl, provider: 'kakao' } }
export const 구글맵: Story = { args: { placeUrl: googlePlace.placeUrl, provider: 'google' } }
