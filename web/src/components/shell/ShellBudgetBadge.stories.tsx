import type { Meta, StoryObj } from '@storybook/react-vite'

import recorded from '@fixtures/turn-events.recorded.json'
import type { Budget, TurnEvent } from '@/lib/api/types'

import { ShellBudgetBadge } from './ShellBudgetBadge'

const meta = {
  title: 'shell/ShellBudgetBadge',
  component: ShellBudgetBadge,
  parameters: { layout: 'padded' },
} satisfies Meta<typeof ShellBudgetBadge>

export default meta
type Story = StoryObj<typeof meta>

// fixtures/turn-events.recorded.json 시나리오 1(route-search) turn 0의 실제 budget 이벤트.
const routeSearchTurn = (recorded as { scenarios: Record<string, { turns: { events: TurnEvent[] }[] }> }).scenarios[
  '1'
].turns[0]
const REAL_BUDGET = (routeSearchTurn.events.find((e) => e.type === 'budget')!.data) as Budget

export const Default: Story = {
  args: { budget: REAL_BUDGET },
}

/** 한도에 가까워진 상태 — 같은 실제 budget 모양에서 숫자만 한도 근접으로 바꿔 확인. */
export const NearCap: Story = {
  args: { budget: { ...REAL_BUDGET, textSearchCalls: 29, detailsCalls: 60, photoCalls: 95, photoCap: 100 } },
}

/** 아직 budget 이벤트가 안 왔을 때 — 가짜 숫자를 보여주지 않고 아무것도 그리지 않는다. */
export const Empty: Story = {
  args: { budget: null },
}
