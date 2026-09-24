// turnStore 핵심 규칙 시험: 지난 turnId 이벤트 버리기, 지도 이동 우선순위,
// 이어지는 질문에는 clientLocation을 보내지 않는 규칙(발주서 6절 시험 목록).

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { setTurnClientForTests, useTurnStore } from './turnStore'

import type { StartTurnParams, TurnClient, TurnEventCallback } from '../api/turnClientTypes'
import type { TurnEvent } from '../api/types'

function createFakeTurnClient() {
  const calls: StartTurnParams[] = []
  const emitters: { turnId: string; emit: TurnEventCallback }[] = []
  let counter = 0
  const client: TurnClient = {
    async startTurn(params, onEvent) {
      calls.push(params)
      counter += 1
      const turnId = `fake-${counter}`
      emitters.push({ turnId, emit: onEvent })
      return { turnId, session: 'fake-session', close: () => {} }
    },
    async cancelTurn() {},
  }
  return { client, calls, emitters }
}

beforeEach(() => {
  useTurnStore.getState().reset()
})

afterEach(() => {
  setTurnClientForTests(null)
})

describe('지난 turnId 이벤트 버리기', () => {
  it('새 턴을 시작하면 이전 turnId의 뒤늦은 이벤트는 무시한다', async () => {
    const { client, emitters } = createFakeTurnClient()
    setTurnClientForTests(client)

    await useTurnStore.getState().startTurn({ message: '홍대 술집 추천' })
    await useTurnStore.getState().startTurn({ message: '이번엔 합정에서 찾아줘' })

    expect(emitters).toHaveLength(2)
    expect(useTurnStore.getState().turnId).toBe(emitters[1].turnId)

    const staleAnswer: TurnEvent = {
      seq: 1,
      t: 100,
      type: 'answer',
      data: { summary: '홍대 답변(버려져야 함)', conditions: [], placeNotes: [], placeEvidence: [], limitations: [], suggestions: [] },
    }
    emitters[0].emit(emitters[0].turnId, staleAnswer)
    expect(useTurnStore.getState().answer).toBeNull()

    const freshAnswer: TurnEvent = {
      seq: 1,
      t: 100,
      type: 'answer',
      data: { summary: '합정 답변', conditions: [], placeNotes: [], placeEvidence: [], limitations: [], suggestions: [] },
    }
    emitters[1].emit(emitters[1].turnId, freshAnswer)
    expect(useTurnStore.getState().answer?.summary).toBe('합정 답변')
  })
})

describe('지도 이동 우선순위', () => {
  it('echo.anchor -> understood.plan.origin -> places.searchParams.location 순으로 뒤에 온 것이 덮는다', async () => {
    const { client, emitters } = createFakeTurnClient()
    setTurnClientForTests(client)
    await useTurnStore.getState().startTurn({ message: '강남에서 판교 가는 길에 점심' })
    const { turnId, emit } = emitters[0]

    emit(turnId, { seq: 1, t: 0, type: 'turn.accepted', data: { turnId, message: '강남에서 판교 가는 길에 점심' } })
    emit(turnId, {
      seq: 2,
      t: 10,
      type: 'echo',
      data: { chips: [{ kind: 'place', text: '강남' }], anchor: { lat: 37.5, lng: 127.0, name: '강남', source: 'station' } },
    })
    expect(useTurnStore.getState().mapFocus).toEqual({ lat: 37.5, lng: 127.0, name: '강남', source: 'anchor' })

    emit(turnId, {
      seq: 3,
      t: 1000,
      type: 'understood',
      data: {
        action: 'search',
        plan: { query: 'q', origin: { name: '강남', lat: 37.51, lng: 127.01 } },
        conditions: [],
      },
    })
    expect(useTurnStore.getState().mapFocus).toEqual({ lat: 37.51, lng: 127.01, name: '강남', source: 'plan-origin' })

    emit(turnId, {
      seq: 4,
      t: 2000,
      type: 'places',
      data: {
        response: {
          query: 'q',
          processedQuery: '',
          queryType: 'simple',
          scenarios: [],
          confidence: 1,
          provider: 'kakao',
          distanceMode: null,
          distanceThreshold: null,
          travelMode: null,
          searchParams: { location: { name: '강남역', lat: 37.52, lng: 127.02 }, destination: null, radius: 1000, keywords: [], categoryCode: null, sort: 'accuracy' },
          places: [],
          totalCount: 0,
          summary: '',
          contextNote: null,
          limitations: [],
          followUpQuestions: [],
          timeCondition: null,
          meta: { apiCalls: 0, cacheHits: 0, strategyUsed: 'radius', duplicatesRemoved: 0, enrichmentStatus: 'none' },
        },
      },
    })
    expect(useTurnStore.getState().mapFocus).toEqual({ lat: 37.52, lng: 127.02, name: '강남역', source: 'search-location' })
  })
})

describe('이어지는 질문에는 clientLocation을 보내지 않는다', () => {
  it('직전 결과(response)가 있는 상태에서 startTurn을 부르면 clientLocation이 빠진다', async () => {
    const { client, calls, emitters } = createFakeTurnClient()
    setTurnClientForTests(client)

    await useTurnStore.getState().startTurn({ message: '근처 라멘', clientLocation: { lat: 35.6595, lng: 139.7004 } })
    expect(calls[0].clientLocation).toEqual({ lat: 35.6595, lng: 139.7004 })

    // 첫 턴의 결과가 도착했다고 가정한다.
    const { turnId, emit } = emitters[0]
    emit(turnId, {
      seq: 1,
      t: 0,
      type: 'places',
      data: {
        response: {
          query: 'q', processedQuery: '', queryType: 'simple', scenarios: [], confidence: 1,
          provider: 'google', distanceMode: null, distanceThreshold: null, travelMode: null,
          searchParams: { location: { name: null, lat: 35.66, lng: 139.7 }, destination: null, radius: 1000, keywords: [], categoryCode: null, sort: 'accuracy' },
          places: [], totalCount: 0, summary: '', contextNote: null, limitations: [], followUpQuestions: [], timeCondition: null,
          meta: { apiCalls: 0, cacheHits: 0, strategyUsed: 'radius', duplicatesRemoved: 0, enrichmentStatus: 'none' },
        },
      },
    })
    expect(useTurnStore.getState().response).not.toBeNull()

    await useTurnStore.getState().startTurn({ message: '그중에 가까운 데만', clientLocation: { lat: 35.6595, lng: 139.7004 } })
    expect(calls[1].clientLocation).toBeUndefined()
  })
})

function makePlacesEvent(query: string): TurnEvent {
  return {
    seq: 1,
    t: 0,
    type: 'places',
    data: {
      response: {
        query,
        processedQuery: '',
        queryType: 'simple',
        scenarios: [],
        confidence: 1,
        provider: 'kakao',
        distanceMode: null,
        distanceThreshold: null,
        travelMode: null,
        searchParams: { location: { name: null, lat: 37.5, lng: 127.0 }, destination: null, radius: 1000, keywords: [], categoryCode: null, sort: 'accuracy' },
        places: [],
        totalCount: 0,
        summary: '',
        contextNote: null,
        limitations: [],
        followUpQuestions: [],
        timeCondition: null,
        meta: { apiCalls: 0, cacheHits: 0, strategyUsed: 'radius', duplicatesRemoved: 0, enrichmentStatus: 'none' },
      },
    },
  }
}

describe('이전 결과 흐리게(previousResponse)', () => {
  it('새 턴을 시작하면 직전 response가 previousResponse로 넘어가고, 새 places가 오면 비워진다', async () => {
    const { client, emitters } = createFakeTurnClient()
    setTurnClientForTests(client)

    await useTurnStore.getState().startTurn({ message: '강남역 근처 카페' })
    emitters[0].emit(emitters[0].turnId, makePlacesEvent('강남역 근처 카페'))
    expect(useTurnStore.getState().response?.query).toBe('강남역 근처 카페')
    expect(useTurnStore.getState().previousResponse).toBeNull()

    // 새 턴을 시작하면 response는 비워지고, 그 직전 값이 previousResponse로 넘어간다.
    await useTurnStore.getState().startTurn({ message: '홍대 술집' })
    expect(useTurnStore.getState().response).toBeNull()
    expect(useTurnStore.getState().previousResponse?.query).toBe('강남역 근처 카페')

    // 새 turnId로 진짜 새 결과가 오면 previousResponse는 비워진다.
    emitters[1].emit(emitters[1].turnId, makePlacesEvent('홍대 술집'))
    expect(useTurnStore.getState().response?.query).toBe('홍대 술집')
    expect(useTurnStore.getState().previousResponse).toBeNull()
  })
})
