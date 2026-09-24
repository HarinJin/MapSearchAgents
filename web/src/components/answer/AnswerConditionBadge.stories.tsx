import type { Meta, StoryObj } from '@storybook/react-vite'

import recorded from '@fixtures/turn-events.recorded.json'
import type { Answer, TurnEvent } from '@/lib/api/types'

import { AnswerConditionBadge } from './AnswerConditionBadge'

const meta = {
  title: 'answer/AnswerConditionBadge',
  component: AnswerConditionBadge,
  parameters: { layout: 'padded' },
  // 기본 args — 아래 목록형 스토리들은 render가 여러 개를 직접 그려서 args를 안 쓰지만,
  // CSF3 타입은 그래도 args를 요구한다. meta에 기본값을 채워 두면 각 스토리에서 다시 안 적어도 된다.
  args: { status: 'met', label: '' },
} satisfies Meta<typeof AnswerConditionBadge>

export default meta
type Story = StoryObj<typeof meta>

const routeAnswer = (
  (recorded as { scenarios: { turns: { events: TurnEvent[] }[] }[] }).scenarios[1].turns[0].events.find(
    (e) => e.type === 'answer',
  )!.data
) as Answer

/** 실제 answer.conditions(시나리오 1, 강남→판교 경로) — met + unknown 두 상태. */
export const FromRealAnswer: Story = {
  render: () => (
    <div className="flex flex-col gap-s">
      {routeAnswer.conditions.map((c, i) => (
        <AnswerConditionBadge key={i} status={c.status} label={c.label} note={c.note} />
      ))}
    </div>
  ),
}

export const AllStates: Story = {
  render: () => (
    <div className="flex flex-col gap-s">
      <AnswerConditionBadge status="met" label="강남에서 판교 가는 경로상 음식점" />
      <AnswerConditionBadge status="partial" label="아이 놀이공간" note="일부 장소만 리뷰로 확인됨" />
      <AnswerConditionBadge status="unknown" label="점심 식사에 적합한 곳" note="지도 API가 영업시간을 제공하지 않음" />
      <AnswerConditionBadge status="unmet" label="24시간 영업" />
    </div>
  ),
}
