// 목(mock) 서버. 실제 이벤트 모양을 지어내지 않고 fixtures를 t 순서대로 재생한다
// (docs/frontend-build-spec.md 6절, docs/frontend-brief/README.md 4-2절).
// 주소 ?mock=<흐름 이름>&speed=<n> 은 lib/api/client.ts가 읽어 여기로 넘긴다.

import recordedFixture from '@fixtures/turn-events.recorded.json'
import exampleFixture from '@fixtures/turn-events.example.json'
import guideFixture from '@fixtures/guide-events.recorded.json'

import type { GuideClient, GuideStreamHandle } from './guideClientTypes'
import type { StartTurnParams, TurnClient, TurnHandle } from './turnClientTypes'
import type {
  GuideEvent,
  GuidePreviewResponse,
  GuideStartResponse,
  GuideStatusResponse,
  TurnEvent,
} from './types'

interface RawFlowTurn {
  request: Record<string, unknown>
  turnId: string
  events: TurnEvent[]
}

interface RawRecordedScenario {
  id: string
  note?: string
  turns: RawFlowTurn[]
}

interface RawExampleScenario {
  id: string
  userMessage: string
  events: TurnEvent[]
}

/** 재생 흐름 하나(=시나리오)를 이루는 턴들. recorded는 여러 턴, example은 단일 턴이다. */
export interface MockTurnFlow {
  /** `${source}/${id}` 꼴. ?mock= 값으로 그대로 쓴다. */
  key: string
  source: 'recorded' | 'example'
  id: string
  note?: string
  turns: RawFlowTurn[]
}

function buildFlows(): MockTurnFlow[] {
  const flows: MockTurnFlow[] = []

  const recorded = recordedFixture as { scenarios: RawRecordedScenario[] }
  for (const scenario of recorded.scenarios) {
    flows.push({
      key: `recorded/${scenario.id}`,
      source: 'recorded',
      id: scenario.id,
      note: scenario.note,
      turns: scenario.turns,
    })
  }

  const example = exampleFixture as { scenarios: RawExampleScenario[] }
  for (const scenario of example.scenarios) {
    const accepted = scenario.events.find((e): e is Extract<TurnEvent, { type: 'turn.accepted' }> => e.type === 'turn.accepted')
    flows.push({
      key: `example/${scenario.id}`,
      source: 'example',
      id: scenario.id,
      turns: [
        {
          request: { message: scenario.userMessage },
          turnId: accepted?.data.turnId ?? scenario.id,
          events: scenario.events,
        },
      ],
    })
  }

  return flows
}

let cachedFlows: MockTurnFlow[] | null = null

function allFlows(): MockTurnFlow[] {
  if (!cachedFlows) cachedFlows = buildFlows()
  return cachedFlows
}

/** SearchStarterChips 등 화면에서 "어떤 목 흐름을 고를 수 있는지" 보여줄 때 쓴다. */
export function listMockTurnFlows(): MockTurnFlow[] {
  return allFlows()
}

export function getMockTurnFlow(flowKey: string): MockTurnFlow | undefined {
  return allFlows().find((f) => f.key === flowKey)
}

/** 흐름의 원본 턴 배열(타이밍 없이)을 그대로 돌려준다 — 순서·모양을 확인하는 단위 시험용. */
export function getMockTurnFlowTurns(flowKey: string): RawFlowTurn[] {
  const flow = getMockTurnFlow(flowKey)
  if (!flow) throw new Error(`알 수 없는 목 흐름: ${flowKey}`)
  return flow.turns
}

/**
 * flow.turns[cursor]를 t 순서대로 재생한다. cursor는 client 인스턴스마다 따로 가지고
 * 있어서, 되묻기 답(replyTo)이나 좁히기 다음 메시지가 오면 "다음 턴"을 이어 재생한다
 * (README 4-2 "되묻기에 답하기"). 실제로 어떤 request가 왔는지는 보지 않고 순서로만
 * 판단한다 — 목은 재생기일 뿐 해석기가 아니기 때문이다.
 */
export function createMockTurnClient(flowKey: string, speed = 1): TurnClient {
  const flow = getMockTurnFlow(flowKey)
  if (!flow) throw new Error(`알 수 없는 목 흐름: ${flowKey}`)
  const effectiveSpeed = speed > 0 ? speed : 1
  let cursor = 0

  return {
    async startTurn(_params: StartTurnParams, onEvent): Promise<TurnHandle> {
      if (cursor >= flow.turns.length) {
        throw new Error(`목 흐름 "${flowKey}"의 턴을 모두 재생했습니다`)
      }
      const turn = flow.turns[cursor]
      cursor += 1

      const cancelled = { current: false }
      const timers: ReturnType<typeof setTimeout>[] = []
      for (const event of turn.events) {
        const delay = event.t / effectiveSpeed
        timers.push(
          setTimeout(() => {
            if (cancelled.current) return
            onEvent(turn.turnId, event)
          }, delay),
        )
      }

      return {
        turnId: turn.turnId,
        session: 'mock-session',
        close: () => {
          cancelled.current = true
          timers.forEach(clearTimeout)
        },
      }
    },

    async cancelTurn(): Promise<void> {
      // 목은 서버가 없어 취소할 것이 없다. close()가 같은 역할을 한다.
    },
  }
}

// ---------------------------------------------------------------------------
// 가이드 흐름 재생 (guide-events.recorded.json)
// ---------------------------------------------------------------------------

interface RawGuideFixture {
  turn: { request: Record<string, unknown>; turnId: string; events: TurnEvent[] }
  guidePreview: GuidePreviewResponse
  guideStart: GuideStartResponse
  guideEvents: GuideEvent[]
  guideStatusAfterDone: GuideStatusResponse & { jobId?: string }
}

const MOCK_GUIDE_EVENTS_URL = 'mock://guide-events'

/**
 * guide-events.recorded.json 하나만 재생한다(해외 질문 턴 → 비용 미리보기 → 시작 →
 * 진행 스트림 → 끝난 뒤 status). 여러 가이드 흐름이 생기면 turnClient처럼 flowKey를
 * 받도록 넓히면 된다.
 */
export function createMockGuideClient(speed = 1): GuideClient {
  const fixture = guideFixture as RawGuideFixture
  const effectiveSpeed = speed > 0 ? speed : 1
  const startedAt = { current: 0 }
  const totalDurationMs = fixture.guideEvents.reduce((max, e) => Math.max(max, e.t), 0)

  return {
    async previewGuide(): Promise<GuidePreviewResponse> {
      return fixture.guidePreview
    },

    async startGuide(): Promise<GuideStartResponse> {
      startedAt.current = Date.now()
      return { ...fixture.guideStart, events: MOCK_GUIDE_EVENTS_URL }
    },

    openGuideEvents(_eventsUrl, onEvent): GuideStreamHandle {
      const cancelled = { current: false }
      const timers: ReturnType<typeof setTimeout>[] = []
      for (const event of fixture.guideEvents) {
        const delay = event.t / effectiveSpeed
        timers.push(
          setTimeout(() => {
            if (cancelled.current) return
            onEvent(event)
          }, delay),
        )
      }
      return {
        close: () => {
          cancelled.current = true
          timers.forEach(clearTimeout)
        },
      }
    },

    async pollGuideStatus(): Promise<GuideStatusResponse> {
      const elapsed = (Date.now() - startedAt.current) * effectiveSpeed
      if (startedAt.current === 0 || elapsed < totalDurationMs) {
        return { status: 'running', stage: 'collect', progress: { done: 0, total: fixture.guidePreview.placesCount } }
      }
      return fixture.guideStatusAfterDone
    },
  }
}
