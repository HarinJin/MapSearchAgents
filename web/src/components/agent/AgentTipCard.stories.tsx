import type { Meta, StoryObj } from '@storybook/react-vite'

import { WAITING_TIPS } from '@/lib/tips'

import { AgentTipCard } from './AgentTipCard'

const meta: Meta<typeof AgentTipCard> = {
  title: 'agent/AgentTipCard',
  component: AgentTipCard,
  parameters: { layout: 'centered' },
}
export default meta

type Story = StoryObj<typeof AgentTipCard>

export const AutoCycling: Story = {
  name: '자동 순환(6초마다)',
  args: {},
}

export const RouteLens: Story = {
  name: '경로 렌즈 고정(시험용)',
  args: { activeIndex: WAITING_TIPS.findIndex((t) => t.lens === 'route') },
}

export const EvidenceLensPaid: Story = {
  name: '리뷰 근거 렌즈(유료 안내 포함)',
  args: { activeIndex: WAITING_TIPS.findIndex((t) => t.lens === 'evidence') },
}
