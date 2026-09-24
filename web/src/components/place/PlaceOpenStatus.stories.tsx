import type { Meta, StoryObj } from '@storybook/react-vite'
import { PlaceOpenStatus } from './PlaceOpenStatus'
import guideData from '@fixtures/guide-data.shibuya-ramen.json'

const openPlace = guideData.places.find((p) => p.openNow === true)!
const closedPlace = guideData.places.find((p) => p.openNow === false)!

const meta: Meta<typeof PlaceOpenStatus> = {
  title: '장소/PlaceOpenStatus',
  component: PlaceOpenStatus,
  parameters: { layout: 'centered' },
}
export default meta
type Story = StoryObj<typeof PlaceOpenStatus>

export const 영업중: Story = { args: { openNow: openPlace.openNow } }
export const 영업종료: Story = { args: { openNow: closedPlace.openNow } }
export const 확인안됨_카카오: Story = { args: { openNow: null } }
export const 마감임박경고: Story = { args: { openNow: true, closingWarning: '30분 후 마감' } }
