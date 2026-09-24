import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'

import { HistoryFavoriteToggle } from './HistoryFavoriteToggle'

const meta = {
  title: 'history/HistoryFavoriteToggle',
  component: HistoryFavoriteToggle,
  parameters: { layout: 'padded' },
  args: { favorite: false, onToggle: () => {} },
} satisfies Meta<typeof HistoryFavoriteToggle>

export default meta
type Story = StoryObj<typeof meta>

function Controlled({ initial }: { initial: boolean }) {
  const [favorite, setFavorite] = React.useState(initial)
  return <HistoryFavoriteToggle favorite={favorite} onToggle={() => setFavorite((v) => !v)} />
}

export const Off: Story = {
  render: () => <Controlled initial={false} />,
}

export const On: Story = {
  render: () => <Controlled initial={true} />,
}
