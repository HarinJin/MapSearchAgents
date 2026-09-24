// 목 재생 순서 시험 — fixtures의 이벤트가 t 오름차순으로, 여러 턴이면 순서대로
// 재생되는지 확인한다(발주서 6절 시험 목록).

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createMockGuideClient, createMockTurnClient, getMockTurnFlowTurns, listMockTurnFlows } from './mockClient'

import type { TurnEvent } from './types'

describe('listMockTurnFlows', () => {
  it('recorded·example 두 출처의 흐름을 모두 담는다', () => {
    const flows = listMockTurnFlows()
    const keys = flows.map((f) => f.key)
    expect(keys).toContain('recorded/route-search')
    expect(keys).toContain('recorded/clarify-then-reply')
    expect(keys).toContain('recorded/search-then-refine')
    expect(keys).toContain('recorded/superseded')
    expect(keys).toContain('example/route-search')
    expect(keys).toContain('example/clarify-location')
  })
})

describe('createMockTurnClient — 재생 순서', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('이벤트를 t 오름차순으로 재생한다', async () => {
    const received: TurnEvent[] = []
    const client = createMockTurnClient('example/route-search', 1)
    const rawTurns = getMockTurnFlowTurns('example/route-search')
    const expectedOrder = rawTurns[0].events.map((e) => e.type)

    await client.startTurn({ message: '강남에서 판교 가는 길에 점심 먹을 곳' }, (_turnId, event) => {
      received.push(event)
    })

    await vi.runAllTimersAsync()

    expect(received.map((e) => e.type)).toEqual(expectedOrder)
    // t가 오름차순이므로 도착 순서도 오름차순이어야 한다.
    const ts = received.map((e) => e.t)
    expect(ts).toEqual([...ts].sort((a, b) => a - b))
  })

  it('speed 배수만큼 더 빨리 끝난다', async () => {
    const timestamps: number[] = []
    const client = createMockTurnClient('example/route-search', 10)
    await client.startTurn({ message: 'x' }, () => {
      timestamps.push(Date.now())
    })
    // speed=10이면 마지막 이벤트(t=43010)가 4301ms 근처에 온다.
    await vi.advanceTimersByTimeAsync(4302)
    const rawTurns = getMockTurnFlowTurns('example/route-search')
    expect(timestamps.length).toBe(rawTurns[0].events.length)
  })

  it('여러 턴이 있는 흐름은 startTurn을 다시 부르면 다음 턴을 이어 재생한다', async () => {
    const firstTurnMessages: TurnEvent[] = []
    const secondTurnMessages: TurnEvent[] = []
    const client = createMockTurnClient('recorded/clarify-then-reply', 1000)

    const handle1 = await client.startTurn({ message: '30대 부부가 5-6세 아이를 데리고 방문할 카페' }, (_id, e) =>
      firstTurnMessages.push(e),
    )
    await vi.runAllTimersAsync()
    expect(firstTurnMessages.at(-1)?.type).toBe('turn.done')
    expect(handle1.turnId).toMatch(/^t_/)

    const handle2 = await client.startTurn({ message: '광교', replyTo: handle1.turnId, clarifyOption: 'input' }, (_id, e) =>
      secondTurnMessages.push(e),
    )
    await vi.runAllTimersAsync()

    expect(handle2.turnId).not.toBe(handle1.turnId)
    expect(secondTurnMessages.some((e) => e.type === 'answer')).toBe(true)
  })
})

describe('createMockGuideClient', () => {
  it('previewGuide -> startGuide -> openGuideEvents 순서로 fixtures를 그대로 돌려준다', async () => {
    vi.useFakeTimers()
    const client = createMockGuideClient(1000)
    const preview = await client.previewGuide('session-1')
    expect(preview.confirm).toBe(false)
    expect(preview.placesCount).toBeGreaterThan(0)

    const start = await client.startGuide('session-1')
    expect(start.confirm).toBe(true)
    expect(start.jobId).toBeTruthy()

    const events: string[] = []
    const handle = client.openGuideEvents(start.events, (e) => events.push(e.type))
    await vi.runAllTimersAsync()
    expect(events[0]).toBe('guide.accepted')
    expect(events.at(-1)).toBe('turn.done')
    handle.close()
    vi.useRealTimers()
  })
})
