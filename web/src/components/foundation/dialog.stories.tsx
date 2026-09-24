import type { Meta, StoryObj } from '@storybook/react-vite'

import { Button } from './button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from './dialog'

const meta = {
  title: 'foundation/Dialog',
  component: Dialog,
  parameters: { layout: 'padded' },
} satisfies Meta<typeof Dialog>

export default meta
type Story = StoryObj<typeof meta>

/** GuideCostConfirm 같은 유료 확인 다이얼로그가 얹히는 유리 패널(material.thick). */
export const CostConfirm: Story = {
  render: () => (
    <Dialog defaultOpen>
      <DialogTrigger asChild>
        <Button>가이드 만들기</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>가이드를 만들까요?</DialogTitle>
          <DialogDescription>장소 10곳 × $0.025 = 약 $0.25가 듭니다.</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="text">취소</Button>
          <Button>만들기</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  ),
}
