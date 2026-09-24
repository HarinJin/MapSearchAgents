// 거리 표기 시험 (발주서 6절 시험 목록) — 반경/실거리/경로/직선(distanceMethod) 표기.

import { describe, expect, it } from 'vitest'

import { formatDistance, formatPlaceDistance, formatRouteInfoParts, formatTravelDuration } from './distance'

describe('formatDistance', () => {
  it('1000m 미만은 정수 m로', () => {
    expect(formatDistance(442)).toBe('442m')
    expect(formatDistance(0)).toBe('0m')
  })
  it('1000m 이상은 소수 첫째자리 km로', () => {
    expect(formatDistance(1500)).toBe('1.5km')
    expect(formatDistance(20200)).toBe('20.2km')
  })
  it('null/undefined는 null', () => {
    expect(formatDistance(null)).toBeNull()
    expect(formatDistance(undefined)).toBeNull()
  })
})

describe('formatTravelDuration', () => {
  it('초를 분으로 반올림한다', () => {
    expect(formatTravelDuration(650)).toBe('11분')
    expect(formatTravelDuration(null)).toBeNull()
  })
})

describe('formatPlaceDistance', () => {
  it('travelDistance가 있으면 실거리를 우선한다(point_travel)', () => {
    const result = formatPlaceDistance({ travelDistance: 800, travelDuration: 600, travelMode: 'walking' })
    expect(result?.kind).toBe('travel')
    expect(result?.text).toBe('도보 800m (10분)')
  })

  it('distanceMethod가 straight-line이면 "직선 400m"처럼 구분해서 보여준다', () => {
    const result = formatPlaceDistance({ distance: 400 }, 'straight-line')
    expect(result).toEqual({ text: '직선 400m', kind: 'straight-line' })
  })

  it('일반 반경 검색은 그냥 거리만', () => {
    const result = formatPlaceDistance({ distance: 442 })
    expect(result).toEqual({ text: '442m', kind: 'radius' })
  })

  it('둘 다 없으면 null', () => {
    expect(formatPlaceDistance({})).toBeNull()
  })
})

describe('formatRouteInfoParts', () => {
  it('경로 이탈 거리와 출발지 누적 거리를 함께 만든다', () => {
    const parts = formatRouteInfoParts({ _deviationM: 42, distanceFromStart: 20200 })
    expect(parts).toEqual(['🛣️ 경로에서 42m', '출발지로부터 20.2km 지점'])
  })

  it('값이 없으면 빈 배열', () => {
    expect(formatRouteInfoParts({})).toEqual([])
  })
})
