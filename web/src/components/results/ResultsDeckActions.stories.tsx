import type { Meta, StoryObj } from '@storybook/react-vite'
import { ResultsDeckActions } from './ResultsDeckActions'

const meta: Meta<typeof ResultsDeckActions> = {
  title: '결과/ResultsDeckActions',
  component: ResultsDeckActions,
  parameters: { layout: 'centered' },
  args: { onPass: () => {}, onLike: () => {}, onOpenLikes: () => {} },
}
export default meta
type Story = StoryObj<typeof ResultsDeckActions>

export const 기본: Story = { args: { remaining: 8, likedCount: 2 } }
export const 다넘김: Story = { args: { remaining: 0, likedCount: 3, disabled: true } }
export const 찜없음: Story = { args: { remaining: 10, likedCount: 0 } }
