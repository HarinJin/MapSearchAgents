// fixtures 실제 데이터로 세 가지를 본다: 여러 캐릭터가 같이 일함(1명 크게+작게), 코드 단계만
// 돌 때 캐릭터 없이 문구만, 턴 사이 쉬는 눈. 그리고 turn-events.recorded.json의
// route-search 흐름을 t 순서로 그대로 재생하는 스토리 하나(발주서 5절 지시).
import { useEffect, useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'

import turnEvents from '@fixtures/turn-events.recorded.json'
import { STAGE_DEFAULT_MESSAGE } from '@/lib/cast'

import { AgentStage } from './AgentStage'

import type { AgentStageBubbleProps, AgentStagesMap } from './AgentStage'
import type { TurnEvent } from '@/lib/api/types'

const meta: Meta<typeof AgentStage> = {
  title: 'agent/AgentStage',
  component: AgentStage,
  parameters: { layout: 'padded' },
}
export default meta

type Story = StoryObj<typeof AgentStage>

export const InterpreterWithAdvisor: Story = {
  name: '통역사(크게) + 조언가(작게) 동시 작업',
  args: {
    stages: {
      understand: { status: 'working', message: STAGE_DEFAULT_MESSAGE.understand },
      recommend: { status: 'working', message: STAGE_DEFAULT_MESSAGE.recommend },
    } satisfies AgentStagesMap,
    bubble: { name: '통역사', text: STAGE_DEFAULT_MESSAGE.understand },
  },
}

export const InspectorDone: Story = {
  name: '검수원 방금 완료(잠깐 웃는 눈)',
  args: {
    stages: { verify: { status: 'done' } } satisfies AgentStagesMap,
    bubble: { name: '검수원', text: '조건 확인을 마쳤어요' },
  },
}

export const RecorderFailed: Story = {
  name: '기록원 실패(머쓱)',
  args: {
    stages: { 'guide.write': { status: 'failed', message: '가이드 작성이 실패했어요' } } satisfies AgentStagesMap,
    bubble: { name: '기록원', text: '가이드 작성에 실패했어요. 다시 시도해 주세요' },
  },
}

export const CodeOnlyStage: Story = {
  name: '코드 단계만 돎(캐릭터 없이 문구만)',
  args: {
    stages: { search: { status: 'working', message: STAGE_DEFAULT_MESSAGE.search } } satisfies AgentStagesMap,
    bubble: { name: null, text: STAGE_DEFAULT_MESSAGE.search },
  },
}

export const RestingBetweenTurns: Story = {
  name: '턴 사이(쉬는 눈 하나만)',
  args: { stages: {} },
}

// --- t 순서 재생: fixtures/turn-events.recorded.json 'route-search' 시나리오 -----------------

type StageStatusEvent = Extract<TurnEvent, { type: 'stage.status' }>

const recordedScenarios = (turnEvents as { scenarios: { id: string; turns: { events: TurnEvent[] }[] }[] }).scenarios
const routeSearchScenario = recordedScenarios.find((s) => s.id === 'route-search')!
const stageEvents = routeSearchScenario.turns[0].events.filter(
  (e): e is StageStatusEvent => e.type === 'stage.status',
)

function ReplayRouteSearch() {
  const [stages, setStages] = useState<AgentStagesMap>({})
  const [bubble, setBubble] = useState<AgentStageBubbleProps | null>(null)
  const [playedMs, setPlayedMs] = useState(0)

  useEffect(() => {
    const start = performance.now()
    const timers = stageEvents.map((event) =>
      window.setTimeout(() => {
        setStages((prev) => ({ ...prev, [event.data.stage]: { status: event.data.status, message: event.data.message } }))
        if (event.data.message) setBubble({ name: null, text: event.data.message })
        setPlayedMs(event.t)
      }, event.t / 8), // 실제 최대 30초 흐름을 스토리에서는 8배속으로 줄여서 재생한다.
    )
    return () => {
      timers.forEach((id) => window.clearTimeout(id))
      void start
    }
  }, [])

  return (
    <div className="flex flex-col gap-4">
      <p className="text-xs text-[var(--color-label-secondary)]">
        turn-events.recorded.json · route-search 시나리오를 t 순서로 재생 중(8배속). 재생 시각: {Math.round(playedMs)}ms
      </p>
      <AgentStage stages={stages} bubble={bubble} />
    </div>
  )
}

export const ReplayRecordedRouteSearch: Story = {
  name: 'turn-events.recorded.json 재생(route-search)',
  render: () => <ReplayRouteSearch />,
}
