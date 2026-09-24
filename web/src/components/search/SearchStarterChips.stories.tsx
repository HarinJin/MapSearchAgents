import type { Meta, StoryObj } from '@storybook/react-vite'

import { SearchStarterChips } from './SearchStarterChips'

const meta = {
  title: 'search/SearchStarterChips',
  component: SearchStarterChips,
  parameters: { layout: 'padded' },
} satisfies Meta<typeof SearchStarterChips>

export default meta
type Story = StoryObj<typeof meta>

/** 첫 화면(DeckSlot 비었을 때) — tips.ts STARTER_QUESTIONS 7개, 지어내지 않은 실제 문구. */
export const Default: Story = {
  args: { onSelect: (text) => alert(`전송: ${text}`) },
}

/** 좁은 화면 — 한 열로 쌓인다. */
export const Narrow: Story = {
  render: (args) => (
    <div className="mx-auto w-[390px]">
      <SearchStarterChips {...args} />
    </div>
  ),
  args: { onSelect: (text) => alert(`전송: ${text}`) },
}
