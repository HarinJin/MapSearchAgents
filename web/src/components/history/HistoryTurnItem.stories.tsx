import type { Meta, StoryObj } from '@storybook/react-vite'

import recorded from '@fixtures/turn-events.recorded.json'
import type { Answer, SearchResponse, TurnEvent, UnderstoodData } from '@/lib/api/types'
import type { HistoryEntry } from '@/lib/history/types'

import { HistoryTurnItem } from './HistoryTurnItem'

const meta = {
  title: 'history/HistoryTurnItem',
  component: HistoryTurnItem,
  parameters: { layout: 'padded' },
} satisfies Meta<typeof HistoryTurnItem>

export default meta
type Story = StoryObj<typeof meta>

const scenarios = (recorded as { scenarios: Record<string, { turns: { events: TurnEvent[]; request: Record<string, unknown> }[] }> })
  .scenarios
const routeTurn = scenarios['1'].turns[0]
const routeUnderstood = routeTurn.events.find((e) => e.type === 'understood')!.data as UnderstoodData
const routeResponse = (routeTurn.events.find((e) => e.type === 'places')!.data as { response: SearchResponse }).response
const routeAnswer = routeTurn.events.find((e) => e.type === 'answer')!.data as Answer

const NOW = new Date('2026-09-24T21:00:00+09:00').getTime()

const baseEntry: HistoryEntry = {
  id: 't_route',
  message: routeTurn.request.message as string,
  timestamp: NOW - 3 * 60 * 60 * 1000,
  favorite: false,
  kind: 'search',
  understood: routeUnderstood,
  response: routeResponse,
  answer: routeAnswer,
  recommendations: [],
  liked: [],
  passed: [],
  chosen: null,
  sort: 'recommended',
  guideUrl: null,
  reviewedPlaceIds: [],
}

const commonArgs = {
  now: NOW,
  onExpand: (id: string) => alert(`펼치기: ${id}`),
  onToggleFavorite: (id: string) => alert(`즐겨찾기 전환: ${id}`),
  onResend: (message: string) => alert(`다시 보내기: ${message}`),
}

/** 3시간 전 검색 결과(실제 fixtures) — "N시간 전 결과" 표시. */
export const Default: Story = {
  args: { entry: baseEntry, ...commonArgs },
}

export const Favorite: Story = {
  args: { entry: { ...baseEntry, favorite: true }, ...commonArgs },
}

export const Chosen: Story = {
  args: { entry: { ...baseEntry, chosen: routeResponse.places[0].id, liked: [routeResponse.places[0].id] }, ...commonArgs },
}

export const ClarifyKind: Story = {
  args: {
    entry: { ...baseEntry, kind: 'clarify', response: null, timestamp: NOW - 5 * 60 * 1000 },
    ...commonArgs,
  },
}
