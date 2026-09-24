import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'

import { ShellGlassPanel } from './ShellGlassPanel'
import { ShellSheet } from './ShellSheet'

const meta = {
  title: 'shell/ShellSheet',
  component: ShellSheet,
  parameters: {
    layout: 'fullscreen',
  },
  args: { dock: null, list: null, open: false, onOpenChange: () => {}, grabberLabel: '결과 없음', listCollapsed: false },
} satisfies Meta<typeof ShellSheet>

export default meta
type Story = StoryObj<typeof meta>

function DockStub() {
  return (
    <ShellGlassPanel className="flex items-center gap-s p-s">
      <div className="flex h-11 flex-1 items-center rounded-field bg-background-secondary px-m text-body">
        강남에서 판교 가는 길에 점심
      </div>
    </ShellGlassPanel>
  )
}

function ListStub() {
  return (
    <ShellGlassPanel className="flex h-full flex-col gap-s p-m">
      <div className="text-headline">결과 15곳</div>
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="rounded-sm bg-background-secondary px-m py-s text-sm">
          {i + 1}. 장소 이름 {i + 1}
        </div>
      ))}
    </ShellGlassPanel>
  )
}

/** 좁은 화면(모바일 뷰포트), 시트 닫힘 — 손잡이만 보인다. */
export const NarrowClosed: Story = {
  render: function Render() {
    const [open, setOpen] = React.useState(false)
    return (
      <div className="relative mx-auto h-[640px] w-[390px] bg-[var(--color-map-style-land)] p-float-inset">
        <ShellSheet
          dock={<DockStub />}
          list={<ListStub />}
          open={open}
          onOpenChange={setOpen}
          grabberLabel="결과 15 · 찜 2"
          listCollapsed={false}
        />
      </div>
    )
  },
}

/** 좁은 화면, 시트 열림 — 손잡이를 누르면 명령창 아래로 목록이 펼쳐진다. */
export const NarrowOpen: Story = {
  render: function Render() {
    const [open, setOpen] = React.useState(true)
    return (
      <div className="relative mx-auto h-[640px] w-[390px] bg-[var(--color-map-style-land)] p-float-inset">
        <ShellSheet
          dock={<DockStub />}
          list={<ListStub />}
          open={open}
          onOpenChange={setOpen}
          grabberLabel="결과 15 · 찜 2"
          listCollapsed={false}
        />
      </div>
    )
  },
}

/** 결과가 없을 때 — 손잡이 문구가 "결과 없음"으로 온다(호출부 책임). */
export const EmptyResults: Story = {
  render: function Render() {
    const [open, setOpen] = React.useState(false)
    return (
      <div className="relative mx-auto h-[640px] w-[390px] bg-[var(--color-map-style-land)] p-float-inset">
        <ShellSheet
          dock={<DockStub />}
          list={<div className="p-m text-body text-label-secondary">아직 찾은 곳이 없어요</div>}
          open={open}
          onOpenChange={setOpen}
          grabberLabel="결과 없음"
          listCollapsed={false}
        />
      </div>
    )
  },
}
