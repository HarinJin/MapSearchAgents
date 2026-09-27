import type { Meta, StoryObj } from '@storybook/react-vite'

import { SearchStarterChips } from './SearchStarterChips'

const meta = {
  title: 'search/SearchStarterChips',
  component: SearchStarterChips,
  parameters: { layout: 'padded' },
} satisfies Meta<typeof SearchStarterChips>

export default meta
type Story = StoryObj<typeof meta>

/** 첫 화면 — 평소에는 추천 한 줄만. 누르면 펼쳐진다(하린 지시 2026-09-27). */
export const Default: Story = {
  args: { onSelect: (text) => alert(`전송: ${text}`) },
}

/** 펼친 상태 — tips.ts STARTER_QUESTIONS 7개, 지어내지 않은 실제 문구. */
export const Expanded: Story = {
  args: { onSelect: (text) => alert(`전송: ${text}`), defaultExpanded: true },
}

/** 좁은 화면. */
export const Narrow: Story = {
  render: (args) => (
    <div className="mx-auto w-[390px]">
      <SearchStarterChips {...args} />
    </div>
  ),
  args: { onSelect: (text) => alert(`전송: ${text}`) },
}
