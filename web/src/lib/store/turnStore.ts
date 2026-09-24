// 현재 턴의 상태 저장소(zustand). docs/frontend-build-spec.md 6절 6번 항목.
// MapScreen(2차 조립)은 이 store의 값만 보고 그린다. 서버·목 연결은 lib/api/client.ts가
// 고른 TurnClient/GuideClient를 통해서만 한다.

import { create } from 'zustand'

import { getGuideClient, getTurnClient } from '../api/client'

import type { GuideClient } from '../api/guideClientTypes'
import type {
  Anchor,
  Answer,
  Budget,
  ClarifyData,
  EchoChip,
  ErrorData,
  GuideEvent,
  GuidePreviewResponse,
  GuideSchema,
  Place,
  Recommendation,
  SearchResponse,
  StageName,
  StageProgress,
  TurnDoneData,
  TurnEvent,
  UnderstoodData,
} from '../api/types'
import type { StartTurnParams, TurnClient } from '../api/turnClientTypes'

// ---------------------------------------------------------------------------
// 보조 타입
// ---------------------------------------------------------------------------

export type StageStatusValue = 'idle' | 'working' | 'done' | 'failed' | 'skipped'

export interface StageInfo {
  status: StageStatusValue
  message?: string
  progress?: StageProgress
}

const ALL_STAGES: StageName[] = [
  'understand',
  'search',
  'route',
  'verify',
  'recommend',
  'guide.collect',
  'guide.write',
  'guide.page',
  'reviews',
]

function initialStages(): Record<StageName, StageInfo> {
  return Object.fromEntries(ALL_STAGES.map((s) => [s, { status: 'idle' as StageStatusValue }])) as Record<
    StageName,
    StageInfo
  >
}

/** 지도 이동 우선순위(발주서 4-2절): 뒤에 온 것이 앞의 것을 덮는다. */
export type MapFocusSource = 'anchor' | 'plan-origin' | 'search-location'

export interface MapFocus {
  lat: number
  lng: number
  name?: string | null
  source: MapFocusSource
}

export type TurnPhase = 'idle' | 'working' | 'clarify' | 'done' | 'error'

export type GuideStatus = 'idle' | 'previewing' | 'running' | 'done' | 'error'

export interface GuideState {
  jobId: string | null
  status: GuideStatus
  preview: GuidePreviewResponse | null
  estimatedSeconds: number | null
  stages: Record<'guide.collect' | 'guide.write' | 'guide.page', StageInfo>
  guide: GuideSchema | null
  url: string | null
  degraded: boolean | null
  error: string | null
  _closeHandle: (() => void) | null
}

function initialGuideState(): GuideState {
  return {
    jobId: null,
    status: 'idle',
    preview: null,
    estimatedSeconds: null,
    stages: {
      'guide.collect': { status: 'idle' },
      'guide.write': { status: 'idle' },
      'guide.page': { status: 'idle' },
    },
    guide: null,
    url: null,
    degraded: null,
    error: null,
    _closeHandle: null,
  }
}

/** enriched 이벤트의 장소를 id로 기존 places에 합친다(README 4-2-1). */
function mergePlacesById(existing: Place[], incoming: Place[]): Place[] {
  const byId = new Map(incoming.map((p) => [p.id, p]))
  return existing.map((p) => (byId.has(p.id) ? { ...p, ...byId.get(p.id) } : p))
}

// ---------------------------------------------------------------------------
// 테스트 전용 클라이언트 주입 — 실제 URL(?mock=)을 건드리지 않고도 turnStore 단위
// 시험을 결정론적으로 돌리기 위함.
// ---------------------------------------------------------------------------

let turnClientOverride: TurnClient | null = null
let guideClientOverride: GuideClient | null = null

export function setTurnClientForTests(client: TurnClient | null): void {
  turnClientOverride = client
}
export function setGuideClientForTests(client: GuideClient | null): void {
  guideClientOverride = client
}

// ---------------------------------------------------------------------------
// Store
// ---------------------------------------------------------------------------

export interface TurnState {
  turnId: string | null
  session: string | null
  message: string | null
  phase: TurnPhase

  echoChips: EchoChip[]
  echoAnchor: Anchor | null

  stages: Record<StageName, StageInfo>

  understood: UnderstoodData | null
  clarify: ClarifyData | null

  recommendations: Recommendation[]
  response: SearchResponse | null
  /**
   * 'places' 이벤트가 올 때마다 하나씩 오른다(가이드의 'enriched' 병합은 올리지 않는다).
   * MapScreen이 resultsStore(카드 뭉치)를 언제 새로 채워야 하는지(진짜 새 검색 결과) 판단하는
   * 열쇠 — turnId만으로는 가이드 진행 중 response가 갱신되는 것과 구분할 수 없다.
   */
  placesRevision: number
  /**
   * 새 턴이 시작해 response가 null이 되는 동안, 그 직전까지 보여주고 있던 결과.
   * 화면(MapScreen)이 "이전 결과 흐리게"(발주서 9절)를 만들 때 이 값으로 옛 카드·목록·
   * 마커를 계속 그리면서 dim 처리한다. 새 'places'가 도착하면 비운다.
   */
  previousResponse: SearchResponse | null
  answer: Answer | null
  budget: Budget | null

  errors: Partial<Record<StageName, ErrorData>>
  done: TurnDoneData | null

  mapFocus: MapFocus | null

  guide: GuideState

  _closeHandle: (() => void) | null

  startTurn(params: StartTurnParams): Promise<void>
  cancelTurn(): Promise<void>
  handleEvent(turnId: string, event: TurnEvent): void

  previewGuide(): Promise<GuidePreviewResponse>
  startGuideFlow(): Promise<void>
  handleGuideEvent(event: GuideEvent): void

  reset(): void
}

function resetPerTurnFields() {
  return {
    echoChips: [] as EchoChip[],
    echoAnchor: null as Anchor | null,
    stages: initialStages(),
    understood: null as UnderstoodData | null,
    clarify: null as ClarifyData | null,
    recommendations: [] as TurnState['recommendations'],
    response: null as SearchResponse | null,
    answer: null as Answer | null,
    errors: {} as Partial<Record<StageName, ErrorData>>,
    done: null as TurnDoneData | null,
    guide: initialGuideState(),
  }
}

export const useTurnStore = create<TurnState>((set, get) => ({
  turnId: null,
  session: null,
  message: null,
  phase: 'idle',

  echoChips: [],
  echoAnchor: null,

  stages: initialStages(),

  understood: null,
  clarify: null,

  recommendations: [],
  response: null,
  placesRevision: 0,
  previousResponse: null,
  answer: null,
  budget: null,

  errors: {},
  done: null,

  mapFocus: null,

  guide: initialGuideState(),

  _closeHandle: null,

  async startTurn(params: StartTurnParams) {
    get()._closeHandle?.()
    get().guide._closeHandle?.()

    // "이어지는 질문(직전 결과가 있을 때)에는 내 위치 좌표를 보내지 않는다"
    // (README 4-2절 — 좁히기 칩을 누를 때마다 지도가 튀는 것을 막기 위함).
    const hasPriorResponse = get().response !== null
    const effectiveParams: StartTurnParams = hasPriorResponse ? { ...params, clientLocation: undefined } : params

    // "이전 결과 흐리게"(발주서 9절) — 지금 보여주고 있던 response를 previousResponse로
    // 넘겨 두면, 화면은 새 places가 올 때까지 그걸 흐리게 계속 그릴 수 있다.
    const carryForwardResponse = get().response ?? get().previousResponse

    set({
      phase: 'working',
      turnId: null,
      session: get().session,
      message: params.message,
      ...resetPerTurnFields(),
      previousResponse: carryForwardResponse,
    })

    const client = turnClientOverride ?? getTurnClient()
    try {
      const handle = await client.startTurn(effectiveParams, (turnId, event) => get().handleEvent(turnId, event))
      set({ turnId: handle.turnId, session: handle.session, _closeHandle: handle.close })
    } catch (err) {
      set({ phase: 'error' })
      throw err
    }
  },

  async cancelTurn() {
    const { turnId, _closeHandle } = get()
    _closeHandle?.()
    if (turnId) {
      const client = turnClientOverride ?? getTurnClient()
      await client.cancelTurn(turnId)
    }
  },

  handleEvent(turnId, event) {
    const state = get()
    // 새 질문을 보냈는데 이전 turnId의 이벤트가 늦게 오면 무시한다(발주서 6-5절).
    if (state.turnId !== null && state.turnId !== turnId) return

    switch (event.type) {
      case 'turn.accepted': {
        set({ turnId: event.data.turnId, message: event.data.message })
        break
      }
      case 'echo': {
        const { chips, anchor } = event.data
        set((s) => ({
          echoChips: chips,
          echoAnchor: anchor ?? s.echoAnchor,
          mapFocus: anchor ? { lat: anchor.lat, lng: anchor.lng, name: anchor.name, source: 'anchor' } : s.mapFocus,
        }))
        break
      }
      case 'stage.status': {
        const { stage, status, message, progress } = event.data
        set((s) => ({ stages: { ...s.stages, [stage]: { status, message, progress } } }))
        break
      }
      case 'understood': {
        const data = event.data
        set({
          understood: data,
          clarify: data.action === 'clarify' ? data.clarify : null,
          phase: data.action === 'clarify' ? 'clarify' : get().phase,
        })
        if (data.action === 'search') {
          const origin = data.plan.origin
          if (origin && 'lat' in origin && origin.lat != null && origin.lng != null) {
            set({ mapFocus: { lat: origin.lat, lng: origin.lng, name: origin.name, source: 'plan-origin' } })
          }
        }
        break
      }
      case 'recommendations': {
        // 늦게 와도 추가만 한다 — 이미 그려진 카드를 밀어내지 않는 건 화면(칩 줄) 몫이다.
        set({ recommendations: event.data.recommendations })
        break
      }
      case 'places': {
        const response = event.data.response
        // 진짜 새 결과가 왔으니 흐리게 보여주던 이전 결과는 치운다.
        set((s) => ({ response, placesRevision: s.placesRevision + 1, previousResponse: null }))
        const loc = response.searchParams?.location
        if (loc && loc.lat != null && loc.lng != null) {
          set({ mapFocus: { lat: loc.lat, lng: loc.lng, name: loc.name, source: 'search-location' } })
        }
        break
      }
      case 'answer': {
        set({ answer: event.data })
        break
      }
      case 'budget': {
        set({ budget: event.data })
        break
      }
      case 'error': {
        // 실패한 칸만 오류로 표시하고 나머지는 계속 산다(발주서 6-7절).
        set((s) => ({ errors: { ...s.errors, [event.data.stage]: event.data } }))
        break
      }
      case 'turn.done': {
        set({ done: event.data, phase: event.data.awaiting === 'clarify' ? 'clarify' : 'done' })
        break
      }
    }
  },

  async previewGuide(): Promise<GuidePreviewResponse> {
    const { session } = get()
    if (!session) throw new Error('세션이 없어 가이드 비용을 미리 볼 수 없습니다')
    const client = guideClientOverride ?? getGuideClient()
    const preview = await client.previewGuide(session)
    set((s) => ({ guide: { ...s.guide, preview, status: 'previewing' } }))
    return preview
  },

  async startGuideFlow(): Promise<void> {
    const { session } = get()
    if (!session) throw new Error('세션이 없어 가이드를 시작할 수 없습니다')
    const client = guideClientOverride ?? getGuideClient()
    const start = await client.startGuide(session)
    const handle = client.openGuideEvents(
      start.events,
      (event) => get().handleGuideEvent(event),
      () => set((s) => ({ guide: { ...s.guide, status: 'error', error: '가이드 연결이 끊겼습니다' } })),
    )
    set((s) => ({
      guide: {
        ...s.guide,
        jobId: start.jobId,
        status: 'running',
        estimatedSeconds: start.estimatedSeconds,
        _closeHandle: handle.close,
      },
    }))
  },

  handleGuideEvent(event: GuideEvent) {
    switch (event.type) {
      case 'guide.accepted': {
        set((s) => ({
          guide: { ...s.guide, jobId: event.data.jobId, status: 'running', estimatedSeconds: event.data.estimatedSeconds },
        }))
        break
      }
      case 'stage.status': {
        const { stage, status, message, progress } = event.data
        if (stage === 'guide.collect' || stage === 'guide.write' || stage === 'guide.page') {
          set((s) => ({ guide: { ...s.guide, stages: { ...s.guide.stages, [stage]: { status, message, progress } } } }))
        }
        break
      }
      case 'enriched': {
        set((s) => ({
          response: s.response ? { ...s.response, places: mergePlacesById(s.response.places, event.data.places) } : s.response,
        }))
        break
      }
      case 'budget': {
        set({ budget: event.data })
        break
      }
      case 'guide': {
        set((s) => ({ guide: { ...s.guide, guide: event.data } }))
        break
      }
      case 'error': {
        set((s) => ({
          guide: {
            ...s.guide,
            error: event.data.message,
            status: event.data.recoverable ? s.guide.status : 'error',
          },
        }))
        break
      }
      case 'turn.done': {
        set((s) => ({
          guide: { ...s.guide, status: 'done', url: event.data.url ?? null, degraded: event.data.degraded ?? null },
        }))
        break
      }
    }
  },

  reset() {
    get()._closeHandle?.()
    get().guide._closeHandle?.()
    set({
      turnId: null,
      session: null,
      message: null,
      phase: 'idle',
      mapFocus: null,
      budget: null,
      _closeHandle: null,
      ...resetPerTurnFields(),
      previousResponse: null,
    })
  },
}))
