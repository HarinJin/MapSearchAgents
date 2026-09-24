import type { Meta, StoryObj } from '@storybook/react-vite'

import recommendations from '@fixtures/recommendations.sonnet.json'
import type { Recommendation } from '@/lib/api/types'

import { SearchRecommendChip } from './SearchRecommendChip'

const meta = {
  title: 'search/SearchRecommendChip',
  component: SearchRecommendChip,
  parameters: { layout: 'padded' },
} satisfies Meta<typeof SearchRecommendChip>

export default meta
type Story = StoryObj<typeof meta>

// fixtures/recommendations.sonnet.json — 실제 Recommender(sonnet) 실행 출력 7건.
const kidsCafeSample = (
  recommendations as { userMessage: string; output: { recommendations: Recommendation[] } }[]
).find((r) => r.userMessage === '30대 부부가 5-6세 아이를 데리고 방문할 카페')!.output.recommendations

/** cost:"free" — 바로 전송(확인 없음). */
export const Free: Story = {
  args: {
    recommendation: kidsCafeSample.find((r) => r.cost === 'free')!,
    onSelect: (q) => alert(`전송: ${q}`),
  },
}

/** cost:"paid" — 처음 누르면 비용 확인 줄이 뜨고, 다시 눌러야 실제로 전송된다(발주서 8절 3번). */
export const Paid: Story = {
  args: {
    recommendation: kidsCafeSample.find((r) => r.cost === 'paid')!,
    onSelect: (q) => alert(`전송: ${q}`),
  },
}
