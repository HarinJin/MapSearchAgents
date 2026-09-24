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

const scenarios = (recorded as { scenarios: { turns: { events: TurnEvent[] }[] }[] }).scenarios
const clarifyUnderstood = scenarios[0].turns[0].events.find((e) => e.type === 'understood')!
  .data as Extract<UnderstoodData, { action: 'clarify' }>

/** 실제 되묻기(시나리오 0, "30대 부부가 5-6세 아이를 데리고 방문할 카페") — 출발지를 몰라
 * 📍 내 위치 / 직접 입력 두 선택지가 온다. */
export const OriginMissing: Story = {
  args: {
    clarify: clarifyUnderstood.clarify,
    onSelectGeolocation: (o) => alert(`geolocation 선택: ${o.label}`),
    // 검수 지적(2026-09-25) 8번 — 카드는 더 이상 입력칸을 그리지 않는다. 명령창에 포커스 +
    // placeholder를 바꾸는 일은 호출부(화면) 몫이라 스토리에서는 요청만 확인한다.
    onRequestInput: (o) => alert(`명령창 포커스 요청: ${o.label} (placeholder: "동네 이름(예: 판교)")`),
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
    onRequestInput: (o) => alert(`명령창 포커스 요청: ${o.label}`),
  },
}

export const Busy: Story = {
  args: {
    ...OriginMissing.args,
    busy: true,
  },
}
