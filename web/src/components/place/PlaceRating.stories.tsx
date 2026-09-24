import type { Meta, StoryObj } from '@storybook/react-vite'
import { PlaceRating } from './PlaceRating'
import { computeDistributionContext } from '@/lib/format'
import guideData from '@fixtures/guide-data.shibuya-ramen.json'

const places = guideData.places
const ctx = computeDistributionContext(places)
const highRated = [...places].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))[0]
const midRated = [...places].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))[Math.floor(places.length / 2)]

const meta: Meta<typeof PlaceRating> = {
  title: '장소/PlaceRating',
  component: PlaceRating,
  parameters: { layout: 'centered' },
}
export default meta
type Story = StoryObj<typeof PlaceRating>

export const 상위권_일본기준우수: Story = {
  args: { place: highRated, ctx },
  render: (args) => (
    <div className="w-64">
      <PlaceRating {...args} />
    </div>
  ),
}

export const 중간권: Story = {
  args: { place: midRated, ctx },
  render: (args) => (
    <div className="w-64">
      <PlaceRating {...args} />
    </div>
  ),
}

export const 표본부족이면막대숨김: Story = {
  args: { place: highRated, ctx: { rating: null, count: null } },
  render: (args) => (
    <div className="w-64">
      <PlaceRating {...args} />
    </div>
  ),
}

export const 카카오는평점없음_아무것도안그림: Story = {
  args: { place: { rating: null, reviewCount: null }, ctx },
  render: (args) => (
    <div className="w-64">
      <PlaceRating {...args} />
    </div>
  ),
}
