import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'

import recorded from '@fixtures/turn-events.recorded.json'
import type { Answer, SearchResponse, TurnEvent, UnderstoodData } from '@/lib/api/types'
import type { HistoryEntry } from '@/lib/history/types'

import { HistoryPanel } from './HistoryPanel'

const meta = {
  title: 'history/HistoryPanel',
  component: HistoryPanel,
  parameters: { layout: 'fullscreen' },
  args: {
    entries: [],
    open: false,
    onOpenChange: () => {},
    onExpand: () => {},
    onToggleFavorite: () => {},
    onResend: () => {},
  },
} satisfies Meta<typeof HistoryPanel>

export default meta
type Story = StoryObj<typeof meta>

const scenarios = (
  recorded as { scenarios: { turns: { events: TurnEvent[]; request: Record<string, unknown> }[] }[] }
).scenarios
const NOW = new Date('2026-09-24T21:00:00+09:00').getTime()

function entryFrom(scenario: number, turn: number, overrides: Partial<HistoryEntry>): HistoryEntry {
  const t = scenarios[scenario].turns[turn]
  const understood = t.events.find((e) => e.type === 'understood')?.data as UnderstoodData | undefined
  const placesEvent = t.events.find((e) => e.type === 'places')?.data as { response: SearchResponse } | undefined
  const answer = t.events.find((e) => e.type === 'answer')?.data as Answer | undefined
  return {
    id: `${scenario}-${turn}`,
    message: t.request.message as string,
    timestamp: NOW,
    favorite: false,
    kind: understood?.action === 'refine' ? 'refine' : understood?.action === 'clarify' ? 'clarify' : 'search',
    understood: understood ?? null,
    response: placesEvent?.response ?? null,
    answer: answer ?? null,
    recommendations: [],
    liked: [],
    passed: [],
    chosen: null,
    sort: 'recommended',
    guideUrl: null,
    reviewedPlaceIds: [],
    ...overrides,
  }
}

// 실제 4개 시나리오에서 뽑은 기록 — 지어낸 문구가 아니라 fixtures 원문 그대로.
const ENTRIES: HistoryEntry[] = [
  entryFrom(1, 0, { timestamp: NOW - 1 * 60 * 60 * 1000, favorite: true }),
  entryFrom(2, 0, { timestamp: NOW - 3 * 60 * 60 * 1000 }),
  entryFrom(2, 1, { timestamp: NOW - 3 * 60 * 60 * 1000 + 60_000 }),
  entryFrom(0, 1, { timestamp: NOW - 26 * 60 * 60 * 1000 }),
]

function Controlled({ entries, saveError }: { entries: HistoryEntry[]; saveError?: string | null }) {
  const [open, setOpen] = React.useState(true)
  return (
    <HistoryPanel
      entries={entries}
      open={open}
      onOpenChange={setOpen}
      onExpand={(id) => alert(`펼치기: ${id}`)}
      onToggleFavorite={(id) => alert(`즐겨찾기 전환: ${id}`)}
      onResend={(message) => alert(`다시 보내기: ${message}`)}
      saveError={saveError}
    />
  )
}

/** 즐겨찾기 1건 + 최근 3건 — 실제 4개 시나리오 기록. 넓은 화면은 왼쪽에서 밀려 나온다. */
export const Default: Story = {
  render: () => <Controlled entries={ENTRIES} />,
}

/** 비었을 때 — 아직 질문 기록이 없을 때의 안내. */
export const Empty: Story = {
  render: () => <Controlled entries={[]} />,
}

/** 저장 실패 알림 자리 — IndexedDB 저장이 실패했을 때. */
export const SaveError: Story = {
  render: () => <Controlled entries={ENTRIES} saveError="이번 턴 기록을 저장하지 못했어요" />,
}
