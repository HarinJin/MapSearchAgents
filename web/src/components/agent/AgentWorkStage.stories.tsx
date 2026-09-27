// 답변 전 작업 무대. 고정 장면 몇 개 + turn-events.recorded.json의 route-search 흐름을 t 순서로
// 재생하는 스토리(말풍선·꾸러미가 넘어가는 모습을 실제 순서로 본다).
import { useEffect, useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'

import turnEvents from '@fixtures/turn-events.recorded.json'
import { STAGE_DEFAULT_MESSAGE } from '@/lib/cast'

import { AgentTipCard } from './AgentTipCard'
import { AgentWorkStage } from './AgentWorkStage'

import type { AgentStagesMap } from './AgentStage'
import type { TurnEvent } from '@/lib/api/types'

const meta: Meta<typeof AgentWorkStage> = {
  title: 'agent/AgentWorkStage',
  component: AgentWorkStage,
  parameters: { layout: 'centered' },
}
export default meta

type Story = StoryObj<typeof AgentWorkStage>

export const Understanding: Story = {
  name: '1. 통역사(크게) 알아듣는 중 + 조언가 같이 시작',
  args: {
    stages: {
      understand: { status: 'working', message: STAGE_DEFAULT_MESSAGE.understand },
      recommend: { status: 'working', message: STAGE_DEFAULT_MESSAGE.recommend },
    } satisfies AgentStagesMap,
  },
}

export const MapSearching: Story = {
  name: '2. 통역사가 계획을 넘김 → 지도 검색 중',
  args: {
    planLabel: '합정역 · 북카페',
    stages: {
      understand: { status: 'done' },
      search: { status: 'working', message: STAGE_DEFAULT_MESSAGE.search },
      recommend: { status: 'working', message: STAGE_DEFAULT_MESSAGE.recommend },
    } satisfies AgentStagesMap,
  },
}

export const Verifying: Story = {
  name: '3. 찾은 15곳을 검수원(크게)이 확인 중',
  args: {
    planLabel: '합정역 · 북카페',
    placesCount: 15,
    recommendationsCount: 2,
    stages: {
      understand: { status: 'done' },
      search: { status: 'done', message: '15곳을 찾았어요' },
      verify: { status: 'working', message: '조건을 확인하는 중' },
      recommend: { status: 'done' },
    } satisfies AgentStagesMap,
  },
}

export const Compact: Story = {
  name: '좁은 화면(390)',
  args: { ...Verifying.args, compact: true },
  parameters: { viewport: { defaultViewport: 'mobile1' } },
}

export const WithTip: Story = {
  name: '넓은 화면 — 아래에 질문 방식 팁',
  args: { ...MapSearching.args, footer: <AgentTipCard activeIndex={0} /> },
}

// --- t 순서 재생 -------------------------------------------------------------------------

type StageStatusEvent = Extract<TurnEvent, { type: 'stage.status' }>
const scenarios = (turnEvents as { scenarios: { id: string; turns: { events: TurnEvent[] }[] }[] }).scenarios
const events = scenarios.find((s) => s.id === 'route-search')!.turns[0].events

function Replay() {
  const [stages, setStages] = useState<AgentStagesMap>({})
  const [placesCount, setPlacesCount] = useState<number | null>(null)
  const [recs, setRecs] = useState(0)
  useEffect(() => {
    const timers = events.map((event) =>
      window.setTimeout(() => {
        if (event.type === 'stage.status') {
          const e = event as StageStatusEvent
          setStages((prev) => ({ ...prev, [e.data.stage]: { status: e.data.status, message: e.data.message } }))
        }
        if (event.type === 'places') setPlacesCount(event.data.response.places.length)
        if (event.type === 'recommendations') setRecs(event.data.recommendations.length)
      }, event.t / 6), // 실제 약 30초 흐름을 6배속으로 재생
    )
    return () => timers.forEach((id) => window.clearTimeout(id))
  }, [])
  return <AgentWorkStage stages={stages} planLabel="강남→판교 · 점심" placesCount={placesCount} recommendationsCount={recs} />
}

export const ReplayRecorded: Story = {
  name: 'turn-events.recorded.json 재생(route-search, 6배속)',
  render: () => <Replay />,
}
