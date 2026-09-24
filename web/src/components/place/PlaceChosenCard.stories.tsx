import type { Meta, StoryObj } from '@storybook/react-vite'
import { PlaceChosenCard } from './PlaceChosenCard'
import routeData from '@fixtures/search-response.route.json'
import guideData from '@fixtures/guide-data.shibuya-ramen.json'
import type { Place } from '@/lib/api/types'

// fixtures JSON은 provider 같은 문자열 필드를 string으로만 추론한다(리터럴 유니언 아님) —
// 실제 값은 항상 'kakao'|'google'이므로 Place로 다시 좁힌다.
const domesticPlace = routeData.response.places[0] as unknown as Place
const overseasPlace = guideData.places[0] as unknown as Place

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
