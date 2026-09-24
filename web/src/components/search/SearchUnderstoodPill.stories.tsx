import type { Meta, StoryObj } from '@storybook/react-vite'

import recorded from '@fixtures/turn-events.recorded.json'
import type { TurnEvent, UnderstoodData } from '@/lib/api/types'

import { SearchUnderstoodPill } from './SearchUnderstoodPill'

const meta = {
  title: 'search/SearchUnderstoodPill',
  component: SearchUnderstoodPill,
  parameters: { layout: 'padded' },
} satisfies Meta<typeof SearchUnderstoodPill>

export default meta
type Story = StoryObj<typeof meta>

const scenarios = (recorded as { scenarios: Record<string, { turns: { events: TurnEvent[] }[] }> }).scenarios
const understoodOf = (scenario: string, turn: number) =>
  scenarios[scenario].turns[turn].events.find((e) => e.type === 'understood')!.data as UnderstoodData

/** action="search" — 실제 경로 검색 이해 결과(강남→판교, 시나리오 1). */
export const Search: Story = {
  args: { understood: understoodOf('1', 0) },
}

/** action="refine" — 좁히기(시나리오 2 turn 1, "그중에 가까운 데만 보여줘"). */
export const Refine: Story = {
  args: { understood: understoodOf('2', 1) },
}

/** action="clarify" — 위치를 몰라 되묻는 상태(시나리오 0). */
export const Clarify: Story = {
  args: { understood: understoodOf('0', 0) },
}

/** understand 단계가 아직 working일 때 — 뼈대 줄. */
export const Loading: Story = {
  args: { understood: null, loading: true },
}

/** 아직 아무것도 안 왔을 때 — 숨김. */
export const Empty: Story = {
  args: { understood: null },
}
