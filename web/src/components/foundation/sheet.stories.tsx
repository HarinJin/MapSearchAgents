import type { Meta, StoryObj } from '@storybook/react-vite'

import { Button } from './button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from './sheet'

const meta = {
  title: 'foundation/Sheet',
  component: Sheet,
  parameters: { layout: 'padded' },
} satisfies Meta<typeof Sheet>

export default meta
type Story = StoryObj<typeof meta>

/** 넓은 화면 HistoryPanel처럼 왼쪽에서 밀려 나오는 유리 패널(material.thick). */
export const FromLeft: Story = {
  render: () => (
    <Sheet defaultOpen>
      <SheetTrigger asChild>
        <Button variant="glass">🕘 지난 질문 열기</Button>
      </SheetTrigger>
      <SheetContent side="left">
        <SheetHeader>
          <SheetTitle>지난 질문</SheetTitle>
          <SheetDescription>최근 20개 + 즐겨찾기</SheetDescription>
        </SheetHeader>
      </SheetContent>
    </Sheet>
  ),
}

export const FromRight: Story = {
  render: () => (
    <Sheet>
      <SheetTrigger asChild>
        <Button>열기</Button>
      </SheetTrigger>
      <SheetContent side="right">
        <SheetHeader>
          <SheetTitle>오른쪽 패널</SheetTitle>
        </SheetHeader>
      </SheetContent>
    </Sheet>
  ),
}
