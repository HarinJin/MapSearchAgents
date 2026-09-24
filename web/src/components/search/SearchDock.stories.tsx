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

/** aboveSlot(추천 카드 줄) + agentSlot — 검수 지적 5번, 캐릭터가 실제 자리를 차지해
 * aboveSlot 내용을 가리지 않는지 확인. */
export const WithAboveSlot: Story = {
  render: () => (
    <Controlled
      aboveSlot={
        <div className="flex gap-xs overflow-x-auto">
          <div className="shrink-0 rounded-card border border-[var(--material-regular-border)] bg-[var(--material-regular-background)] px-m py-s text-sm">
            강남에서 판교 가는 길에 주차 편한 점심 식당
          </div>
        </div>
      }
    />
  ),
}

/** grabber(손잡이) — 좁은 화면에서만 보이는 목록 시트 토글. 명령창 유리판 안쪽 맨 위에 붙는다
 * (검수 지적 2번 — 예전엔 지도 위에 따로 떠 있었다). */
function GrabberStory() {
  const [open, setOpen] = React.useState(false)
  return (
    <div className="mx-auto w-[390px]">
      <Controlled grabber={{ label: '결과 15 · 찜 0', open, onToggle: () => setOpen((v) => !v) }} />
    </div>
  )
}
export const WithGrabber: Story = {
  render: () => <GrabberStory />,
}

/** 보내기 비활성 — fill-tertiary 배경 + 회색 화살표(검수 지적 11번). */
export const SendDisabled: Story = {
  render: () => <Controlled value="" />,
}
