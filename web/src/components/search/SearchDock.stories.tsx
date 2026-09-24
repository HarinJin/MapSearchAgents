import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'

import recorded from '@fixtures/turn-events.recorded.json'
import type { EchoData, TurnEvent } from '@/lib/api/types'

import { SearchDock } from './SearchDock'

const meta = {
  title: 'search/SearchDock',
  component: SearchDock,
  parameters: { layout: 'padded' },
  args: { chips: [], value: '', onChange: () => {}, onSubmit: () => {}, onOpenHistory: () => {} },
} satisfies Meta<typeof SearchDock>

export default meta
type Story = StoryObj<typeof meta>

const routeTurn = (recorded as { scenarios: { turns: { events: TurnEvent[] }[] }[] }).scenarios[1].turns[0]
const echo = routeTurn.events.find((e) => e.type === 'echo')!.data as EchoData
const echoChips = echo.chips.map((c, i) => ({ id: String(i), label: c.text }))

function AgentStageStub() {
  return (
    <div
      className="rounded-full border border-[var(--material-regular-border)] bg-[var(--color-agent-interpreter)]"
      style={{ width: 'var(--size-char-lg-sm)', height: 'var(--size-char-lg-sm)' }}
      aria-label="캐릭터 자리(부품공 C의 AgentStage)"
    />
  )
}

function Controlled(props: Partial<React.ComponentProps<typeof SearchDock>>) {
  const [value, setValue] = React.useState(props.value ?? '')
  return (
    <div className="w-[var(--size-dock-w)]">
      <SearchDock
        chips={props.chips ?? echoChips}
        value={value}
        onChange={setValue}
        onSubmit={() => alert(`전송: ${value}`)}
        onOpenHistory={() => alert('지난 질문 열기')}
        agentSlot={<AgentStageStub />}
        {...props}
      />
    </div>
  )
}

/** 에코 칩 + 캐릭터 자리(agentSlot) — 실제 fixtures 에코 데이터. */
export const Default: Story = {
  render: () => <Controlled />,
}

/** 첫 화면 — 칩 없음, 질문 방식 팁 안내. */
export const FirstScreen: Story = {
  render: () => <Controlled chips={[]} chipsEmptyHint='"가는 길에"라고 말하면 경로 위에서 찾아요.' />,
}

/** 기다리는 중 — 입력은 계속 받는다. */
export const Busy: Story = {
  render: () => <Controlled busy value="" />,
}

/** 캐릭터 자리 없이(agentSlot 미전달) — 부품공 C 연결 전 상태. */
export const NoAgentSlot: Story = {
  render: () => <Controlled agentSlot={undefined} />,
}
