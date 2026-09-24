import type { Meta, StoryObj } from '@storybook/react-vite'
import { Heart, MapPin, Plus, X } from 'lucide-react'

import { Button } from './button'

const meta = {
  title: 'foundation/Button',
  component: Button,
  parameters: { layout: 'padded' },
} satisfies Meta<typeof Button>

export default meta
type Story = StoryObj<typeof meta>

/** 채움·유리·텍스트 3종(발주서 5절 foundation). 채움은 1차 행동(보내기)에만 쓴다. */
export const ThreeVariants: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-m">
      <Button variant="default">보내기</Button>
      <Button variant="glass">
        <MapPin /> 내 위치
      </Button>
      <Button variant="text">다시 고르기</Button>
    </div>
  ),
}

/** 지도 위 아이콘 버튼(ControlSlot) — 44px 최소 터치, 유리 재질. map-shell.html .icon-btn 계승. */
export const GlassIconButtons: Story = {
  render: () => (
    <div className="flex items-center gap-xs rounded-panel bg-background-secondary p-xs">
      <Button variant="glass" size="icon" aria-label="확대">
        <Plus />
      </Button>
      <Button variant="glass" size="icon" aria-label="축소">
        <span className="text-lg leading-none">−</span>
      </Button>
      <Button variant="default" size="icon" aria-label="찜하기">
        <Heart />
      </Button>
      <Button variant="glass" size="icon" aria-label="다음 장소">
        <X />
      </Button>
    </div>
  ),
}

export const Sizes: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-m">
      <Button size="sm">작게</Button>
      <Button size="default">기본(44px 터치)</Button>
      <Button size="lg">크게</Button>
    </div>
  ),
}

export const Disabled: Story = {
  args: { children: '보내는 중', disabled: true },
}
