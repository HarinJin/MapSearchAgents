import type { Meta, StoryObj } from '@storybook/react-vite'

import { Button } from './button'
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle, DrawerTrigger } from './drawer'

const meta = {
  title: 'foundation/Drawer',
  component: Drawer,
  parameters: { layout: 'padded' },
} satisfies Meta<typeof Drawer>

export default meta
type Story = StoryObj<typeof meta>

/** 좁은 화면 ShellSheet·HistoryPanel이 얹히는 바텀 시트. vaul의 끌어서-닫기 스프링을 그대로 쓴다. */
export const Bottom: Story = {
  render: () => (
    <Drawer defaultOpen>
      <DrawerTrigger asChild>
        <Button variant="glass">결과 15 · 찜 2</Button>
      </DrawerTrigger>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>결과 15곳</DrawerTitle>
          <DrawerDescription>끌어서 닫을 수 있어요</DrawerDescription>
        </DrawerHeader>
      </DrawerContent>
    </Drawer>
  ),
}
