import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ResultsSortToggle } from './ResultsSortToggle'
import type { SortKey } from '@/lib/store/resultsStore'

const meta: Meta<typeof ResultsSortToggle> = {
  title: '결과/ResultsSortToggle',
  component: ResultsSortToggle,
  parameters: { layout: 'centered' },
}
export default meta
type Story = StoryObj<typeof ResultsSortToggle>

function Interactive({ showRating }: { showRating?: boolean }) {
  const [sort, setSort] = React.useState<SortKey>('recommended')
  return <ResultsSortToggle value={sort} onChange={setSort} showRating={showRating} />
}

export const 기본_거리평점모두: Story = { render: () => <Interactive /> }
export const 카카오전용_평점숨김: Story = { render: () => <Interactive showRating={false} /> }
