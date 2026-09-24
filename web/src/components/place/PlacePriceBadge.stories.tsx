import type { Meta, StoryObj } from '@storybook/react-vite'
import { PlacePriceBadge } from './PlacePriceBadge'
import guideData from '@fixtures/guide-data.shibuya-ramen.json'

// 참고: 지금 fixtures(2026-07-09 생성본)에는 priceLevel이 아직 없다 — Google 필드는
// docs/ux-evidence-modules.md §1.4가 "무료로 추가 가능"이라고 정리한 신규 필드라 백엔드가
// 아직 fieldMask에 넣지 않았다(보고에 남김). 장소 이름·좌표는 실제 fixtures 값을 쓰고
// priceLevel 값만 Google 문서 enum 중 하나를 대표로 붙였다.
const basePlace = guideData.places[0]

const meta: Meta<typeof PlacePriceBadge> = {
  title: '장소/PlacePriceBadge',
  component: PlacePriceBadge,
  parameters: { layout: 'centered' },
}
export default meta
type Story = StoryObj<typeof PlacePriceBadge>

export const 저렴: Story = { args: { place: { ...basePlace, priceLevel: 'PRICE_LEVEL_INEXPENSIVE' } } }
export const 보통: Story = { args: { place: { ...basePlace, priceLevel: 'PRICE_LEVEL_MODERATE' } } }
export const 비쌈: Story = { args: { place: { ...basePlace, priceLevel: 'PRICE_LEVEL_EXPENSIVE' } } }
export const 매우비쌈: Story = { args: { place: { ...basePlace, priceLevel: 'PRICE_LEVEL_VERY_EXPENSIVE' } } }
export const 미제공이면숨김: Story = { args: { place: basePlace } }
