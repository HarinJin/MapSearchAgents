import type { Meta, StoryObj } from '@storybook/react-vite'
import { PlaceChosenCard } from './PlaceChosenCard'
import routeData from '@fixtures/search-response.route.json'
import guideData from '@fixtures/guide-data.shibuya-ramen.json'

const domesticPlace = routeData.response.places[0]
const overseasPlace = guideData.places[0]

const meta: Meta<typeof PlaceChosenCard> = {
  title: '장소/PlaceChosenCard',
  component: PlaceChosenCard,
  parameters: { layout: 'centered' },
  args: { onBackToShortlist: () => {} },
}
export default meta
type Story = StoryObj<typeof PlaceChosenCard>

export const 국내_가이드버튼없음: Story = { args: { place: domesticPlace } }
export const 해외_가이드진입가능: Story = { args: { place: overseasPlace, onOpenGuide: () => {} } }
