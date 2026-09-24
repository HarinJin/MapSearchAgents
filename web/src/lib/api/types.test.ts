// 봉투({seq,t,type,data}) 파싱 시험 — fixtures를 실제로 import해서 타입이 맞는지,
// 그리고 type 판별 합집합으로 좁혔을 때 data 필드가 기대한 모양인지 확인한다.

import { describe, expect, it } from 'vitest'

import recordedFixture from '@fixtures/turn-events.recorded.json'
import exampleFixture from '@fixtures/turn-events.example.json'
import guideFixture from '@fixtures/guide-events.recorded.json'

import type { GuideEvent, TurnEvent } from './types'

interface RecordedScenario {
  id: string
  turns: { request: Record<string, unknown>; turnId: string; events: TurnEvent[] }[]
}

describe('turn 이벤트 봉투 파싱', () => {
  const recorded = recordedFixture as unknown as { scenarios: RecordedScenario[] }

  it('모든 이벤트가 seq·t·type·data를 갖는다', () => {
    for (const scenario of recorded.scenarios) {
      for (const turn of scenario.turns) {
        for (const event of turn.events) {
          expect(typeof event.seq).toBe('number')
          expect(typeof event.t).toBe('number')
          expect(typeof event.type).toBe('string')
          expect(event.data).toBeTruthy()
        }
      }
    }
  })

  it('turn.accepted의 data는 turnId·message를 갖는다', () => {
    const scenario = recorded.scenarios.find((s) => s.id === 'route-search')
    expect(scenario).toBeTruthy()
    const accepted = scenario!.turns[0].events.find((e) => e.type === 'turn.accepted')
    expect(accepted?.type).toBe('turn.accepted')
    if (accepted?.type === 'turn.accepted') {
      expect(accepted.data.turnId).toMatch(/^t_/)
      expect(typeof accepted.data.message).toBe('string')
    }
  })

  it('좌표를 찾으면 echo가 anchor를 채워서 온다(example.json route-search)', () => {
    // recorded.json의 route-search는 이 실행에서 anchor를 못 찾아 null로 끝났다(실측이라
    // 그대로 둔다). anchor가 채워지는 모양은 example.json 쪽에서 확인한다.
    const example = exampleFixture as unknown as { scenarios: { id: string; events: TurnEvent[] }[] }
    const scenario = example.scenarios.find((s) => s.id === 'route-search')
    const echoEvents = scenario!.events.filter((e) => e.type === 'echo')
    expect(echoEvents.length).toBeGreaterThanOrEqual(1)
    const withAnchor = echoEvents.find((e) => e.type === 'echo' && e.data.anchor !== null)
    expect(withAnchor).toBeTruthy()
    if (withAnchor?.type === 'echo' && withAnchor.data.anchor) {
      expect(typeof withAnchor.data.anchor.lat).toBe('number')
      expect(typeof withAnchor.data.anchor.lng).toBe('number')
    }
  })

  it('understood.action이 clarify면 clarify.options가 있다', () => {
    const scenario = recorded.scenarios.find((s) => s.id === 'clarify-then-reply')
    const understood = scenario!.turns[0].events.find((e) => e.type === 'understood')
    expect(understood?.type).toBe('understood')
    if (understood?.type === 'understood' && understood.data.action === 'clarify') {
      expect(Array.isArray(understood.data.clarify.options)).toBe(true)
      expect(understood.data.clarify.options.length).toBeGreaterThan(0)
    } else {
      throw new Error('clarify 턴을 찾지 못했다')
    }
  })

  it('places.response에는 필수 필드(placeUrl 등)가 있다', () => {
    const scenario = recorded.scenarios.find((s) => s.id === 'route-search')
    const placesEvent = scenario!.turns[0].events.find((e) => e.type === 'places')
    expect(placesEvent?.type).toBe('places')
    if (placesEvent?.type === 'places') {
      const response = placesEvent.data.response
      expect(response.places.length).toBeGreaterThan(0)
      for (const place of response.places) {
        expect(place.placeUrl).toBeTruthy()
      }
      expect(response.route?.decodedPoints.length).toBeGreaterThan(0)
    }
  })

  it('example.json의 두 시나리오도 같은 봉투 모양이다', () => {
    const example = exampleFixture as unknown as { scenarios: { id: string; events: TurnEvent[] }[] }
    expect(example.scenarios.length).toBe(2)
    for (const scenario of example.scenarios) {
      expect(scenario.events[0].type).toBe('turn.accepted')
    }
  })
})

describe('가이드 이벤트 봉투 파싱', () => {
  it('guideEvents가 guide.accepted로 시작해 turn.done으로 끝난다', () => {
    const fixture = guideFixture as unknown as { guideEvents: GuideEvent[] }
    const events = fixture.guideEvents
    expect(events[0].type).toBe('guide.accepted')
    expect(events[events.length - 1].type).toBe('turn.done')
  })

  it('enriched 이벤트의 장소마다 id가 있다(카드 병합 키)', () => {
    const fixture = guideFixture as unknown as { guideEvents: GuideEvent[] }
    const enriched = fixture.guideEvents.find((e) => e.type === 'enriched')
    expect(enriched?.type).toBe('enriched')
    if (enriched?.type === 'enriched') {
      for (const place of enriched.data.places) {
        expect(place.id).toBeTruthy()
      }
    }
  })
})
