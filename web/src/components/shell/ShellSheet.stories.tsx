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
  args: { dock: null, list: null, open: false, hasResults: true, listCollapsed: false },
} satisfies Meta<typeof ShellSheet>

export default meta
type Story = StoryObj<typeof meta>

// 검수 지적(2026-09-25) 2번 — 손잡이는 이제 ShellSheet가 아니라 SearchDock 쪽 유리판 맨 위에
// 붙는다(SearchDock의 grabber prop). 여기 스텁도 그 모양을 그대로 흉내 낸다.
function DockStub({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  return (
    <ShellGlassPanel className="flex w-full min-w-0 flex-col gap-s p-s">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex h-11 w-full flex-col items-center justify-center gap-xs text-caption1 text-text-secondary md:hidden"
      >
        <span className="h-1 w-9 rounded-full bg-separator" aria-hidden />
        <span>결과 15 · 찜 2</span>
      </button>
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

/** 좁은 화면(모바일 폭), 시트 닫힘 — 손잡이(SearchDock 안)만 보인다. */
export const NarrowClosed: Story = {
  render: function Render() {
    const [open, setOpen] = React.useState(false)
    return (
      <div className="relative mx-auto h-[640px] w-[390px] bg-[var(--color-map-style-land)] p-float-inset">
        <ShellSheet
          dock={<DockStub open={open} onToggle={() => setOpen((v) => !v)} />}
          list={<ListStub />}
          open={open}
          hasResults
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
          dock={<DockStub open={open} onToggle={() => setOpen((v) => !v)} />}
          list={<ListStub />}
          open={open}
          hasResults
          listCollapsed={false}
        />
      </div>
    )
  },
}

/** 결과가 없을 때 — hasResults=false면 목록 칸 자체를 그리지 않는다(검수 지적 2번). */
export const EmptyResults: Story = {
  render: function Render() {
    return (
      <div className="relative mx-auto h-[640px] w-[390px] bg-[var(--color-map-style-land)] p-float-inset">
        <ShellSheet
          dock={
            <ShellGlassPanel className="flex w-full min-w-0 flex-col gap-s p-s">
              <div className="flex h-11 flex-1 items-center rounded-field bg-background-secondary px-m text-body">
                무엇을 찾을까요?
              </div>
            </ShellGlassPanel>
          }
          list={<div className="p-m text-body text-text-secondary">아직 찾은 곳이 없어요</div>}
          open={false}
          hasResults={false}
          listCollapsed={false}
        />
      </div>
    )
  },
}
