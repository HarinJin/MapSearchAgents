import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'

import { Button } from '@/components/foundation/button'

import { ShellNotice, type ShellNoticeItem } from './ShellNotice'

const meta = {
  title: 'shell/ShellNotice',
  component: ShellNotice,
  parameters: { layout: 'fullscreen' },
  args: { notices: [], onDismiss: () => {} },
} satisfies Meta<typeof ShellNotice>

export default meta
type Story = StoryObj<typeof meta>

/** 기본 — 정보 알림 1건, 4초 뒤 스스로 사라진다. */
export const Info: Story = {
  render: function Render() {
    const [notices, setNotices] = React.useState<ShellNoticeItem[]>([
      { id: '1', message: '기록을 저장했어요', tone: 'info' },
    ])
    return (
      <div className="relative h-64 bg-[var(--color-map-style-land)]">
        <ShellNotice notices={notices} onDismiss={(id) => setNotices((n) => n.filter((x) => x.id !== id))} />
      </div>
    )
  },
}

/** 쌓임 — 저장 실패(경고) + 점검 보고 제한(오류)이 동시에 쌓인 상태. */
export const Stacked: Story = {
  render: function Render() {
    const [notices, setNotices] = React.useState<ShellNoticeItem[]>([
      { id: '1', message: '이번 턴 기록 저장에 실패했어요', tone: 'warning', durationMs: 0 },
      { id: '2', message: '점검 보고가 분당 한도를 넘어 잠시 건너뛰어요', tone: 'error', durationMs: 0 },
    ])
    return (
      <div className="relative h-64 bg-[var(--color-map-style-land)]">
        <ShellNotice notices={notices} onDismiss={(id) => setNotices((n) => n.filter((x) => x.id !== id))} />
      </div>
    )
  },
}

/** 직접 추가해 보는 상호작용 — 흐름을 막지 않는지 확인용. */
export const Interactive: Story = {
  render: function Render() {
    const [notices, setNotices] = React.useState<ShellNoticeItem[]>([])
    const [seq, setSeq] = React.useState(0)
    return (
      <div className="relative h-64 bg-[var(--color-map-style-land)] p-m">
        <Button
          variant="glass"
          onClick={() => {
            setNotices((n) => [...n, { id: String(seq), message: `알림 ${seq + 1}` }])
            setSeq((s) => s + 1)
          }}
        >
          알림 추가
        </Button>
        <ShellNotice notices={notices} onDismiss={(id) => setNotices((n) => n.filter((x) => x.id !== id))} />
      </div>
    )
  },
}
