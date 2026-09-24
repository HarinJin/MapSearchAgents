import type { Meta, StoryObj } from '@storybook/react-vite'
import { ResultsListRow } from './ResultsListRow'
import routeData from '@fixtures/search-response.route.json'

const place = routeData.response.places[0]

const meta: Meta<typeof ResultsListRow> = {
  title: '결과/ResultsListRow',
  component: ResultsListRow,
  parameters: { layout: 'centered' },
  args: {
    index: 1,
    displayName: place.displayName,
    categoryName: place.categoryName,
    distanceText: '442m',
    onSelect: () => {},
  },
  render: (args) => (
    <ol className="w-72">
      <ResultsListRow {...args} />
    </ol>
  ),
}
export default meta
type Story = StoryObj<typeof ResultsListRow>

export const 기본: Story = { args: { status: null, isTop: false } }
export const 맨위카드강조: Story = { args: { status: null, isTop: true } }
export const 찜: Story = { args: { status: 'liked', isTop: false } }
export const 넘김: Story = { args: { status: 'passed', isTop: false } }
export const 결정됨: Story = { args: { status: 'chosen', isTop: false } }
