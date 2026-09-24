import type { Meta, StoryObj } from '@storybook/react-vite'

import { STAGE_DEFAULT_MESSAGE } from '@/lib/cast'

import { AgentBubble } from './AgentBubble'

const meta: Meta<typeof AgentBubble> = {
  title: 'agent/AgentBubble',
  component: AgentBubble,
  parameters: { layout: 'centered' },
}
export default meta

type Story = StoryObj<typeof AgentBubble>

export const Progress: Story = {
  name: '진행 문구(통역사)',
  args: { name: '통역사', text: STAGE_DEFAULT_MESSAGE.understand },
}

export const CodeOnlyStage: Story = {
  name: '코드 단계 문구(캐릭터 없이 문구만)',
  args: { name: null, text: STAGE_DEFAULT_MESSAGE.search },
}

export const AnswerSummaryClickable: Story = {
  name: '답변 요약(누르면 펼침)',
  args: {
    name: '검수원',
    text: '광교 근처 카페 5곳 중 3곳이 아이 동반과 노키즈존 조건을 모두 충족해요. 나머지는 확인이 필요해요.',
    onClick: () => console.log('[AgentBubble] 답변 카드 펼치기'),
  },
}
