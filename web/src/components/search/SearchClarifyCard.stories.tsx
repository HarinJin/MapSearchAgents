import type { Meta, StoryObj } from '@storybook/react-vite'

import recorded from '@fixtures/turn-events.recorded.json'
import type { TurnEvent, UnderstoodData } from '@/lib/api/types'

import { SearchClarifyCard } from './SearchClarifyCard'

const meta = {
  title: 'search/SearchClarifyCard',
  component: SearchClarifyCard,
  parameters: { layout: 'padded' },
} satisfies Meta<typeof SearchClarifyCard>

export default meta
type Story = StoryObj<typeof meta>

const scenarios = (recorded as { scenarios: Record<string, { turns: { events: TurnEvent[] }[] }> }).scenarios
const clarifyUnderstood = scenarios['0'].turns[0].events.find((e) => e.type === 'understood')!
  .data as Extract<UnderstoodData, { action: 'clarify' }>

/** 실제 되묻기(시나리오 0, "30대 부부가 5-6세 아이를 데리고 방문할 카페") — 출발지를 몰라
 * 📍 내 위치 / 직접 입력 두 선택지가 온다. */
export const OriginMissing: Story = {
  args: {
    clarify: clarifyUnderstood.clarify,
    onSelectGeolocation: (o) => alert(`geolocation 선택: ${o.label}`),
    onSubmitInput: (text) => alert(`입력: ${text}`),
  },
}

/** 목적지·대상을 물을 때는 README 4-2 규칙대로 📍 버튼 없이 직접 입력만 온다(스키마 예시). */
export const DestinationMissing: Story = {
  args: {
    clarify: {
      question: '어디까지 가는 길인지 알려 주세요',
      reason: '도착지가 없어서 경로를 그릴 수 없어요',
      missing: ['destination'],
      options: [{ type: 'input', label: '도착지 이름 직접 입력' }],
    },
    onSelectGeolocation: () => {},
    onSubmitInput: (text) => alert(`입력: ${text}`),
  },
}

export const Busy: Story = {
  args: {
    ...OriginMissing.args,
    busy: true,
  },
}
