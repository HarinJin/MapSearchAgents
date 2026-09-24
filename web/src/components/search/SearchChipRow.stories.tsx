import type { Meta, StoryObj } from '@storybook/react-vite'

import recorded from '@fixtures/turn-events.recorded.json'
import type { EchoData, TurnEvent } from '@/lib/api/types'

import { SearchChipRow } from './SearchChipRow'

const meta = {
  title: 'search/SearchChipRow',
  component: SearchChipRow,
  parameters: { layout: 'padded' },
} satisfies Meta<typeof SearchChipRow>

export default meta
type Story = StoryObj<typeof meta>

const routeTurn = (recorded as { scenarios: Record<string, { turns: { events: TurnEvent[] }[] }> }).scenarios['1']
  .turns[0]
const echo = routeTurn.events.find((e) => e.type === 'echo')!.data as EchoData

/** 에코 칩 — 전송 직후 "들은 것"을 보기만 한다(누를 수 없음). 실제 fixtures 데이터. */
export const Echo: Story = {
  args: {
    items: echo.chips.map((c, i) => ({ id: String(i), label: c.text })),
  },
}

/** 결과 조정 칩 — 실제 answer.suggestions 문장(사용자 말투, 눌러서 그대로 전송). */
export const AdjustSuggestions: Story = {
  args: {
    items: [
      '평점이 높은 곳만 골라서 다시 보여줘.',
      '경로 중간(양재나 청계산 부근)에 있는 곳만 추려줘.',
      '리뷰에 점심시간 웨이팅이나 혼잡 관련 언급이 있는 곳이 있는지 확인해줘.',
    ].map((label, i) => ({ id: String(i), label, onSelect: () => alert(`전송: ${label}`) })),
  },
}

export const WithPaidChip: Story = {
  args: {
    items: [
      { id: '1', label: '평점이 높은 곳만', onSelect: () => {} },
      { id: '2', label: '리뷰에 아이 동반 후기 있는 카페만', onSelect: () => {}, paid: true },
    ],
  },
}

/** 추천이 아직 없을 때 — 질문 방식 팁 1줄(발주서 5절 상태 슬롯). */
export const EmptyWithTip: Story = {
  args: {
    items: [],
    emptyHint: '"가는 길에"라고 말하면 도착지 근처만이 아니라 경로 위에서 찾아요.',
  },
}

export const Empty: Story = {
  args: { items: [] },
}
