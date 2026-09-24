// 경로 이탈 거리 시험 (발주서 6절 시험 목록).

import { describe, expect, it } from 'vitest'

import { attachRouteDeviation, closestPointOnSegment, nearestPointOnPolyline } from './route'

describe('closestPointOnSegment', () => {
  it('점이 선분 중간 위에 있으면 그 점 자신이 가장 가깝다', () => {
    const a = { lat: 37.5, lng: 127.0 }
    const b = { lat: 37.51, lng: 127.0 }
    const p = { lat: 37.505, lng: 127.0 }
    const closest = closestPointOnSegment(p, a, b)
    expect(closest.lat).toBeCloseTo(37.505, 5)
    expect(closest.lng).toBeCloseTo(127.0, 5)
  })

  it('선분 밖으로 벗어난 점은 가장 가까운 끝점으로 잘린다(clamp)', () => {
    const a = { lat: 37.5, lng: 127.0 }
    const b = { lat: 37.51, lng: 127.0 }
    const p = { lat: 37.6, lng: 127.0 } // b보다 더 북쪽
    const closest = closestPointOnSegment(p, a, b)
    expect(closest.lat).toBeCloseTo(37.51, 5)
  })
})

describe('nearestPointOnPolyline', () => {
  it('여러 세그먼트 중 가장 가까운 것을 고른다', () => {
    const decodedPoints = [
      { lat: 37.5, lng: 127.0 },
      { lat: 37.51, lng: 127.0 },
      { lat: 37.51, lng: 127.01 },
    ]
    // 두 번째 세그먼트(37.51, 127.0)-(37.51, 127.01) 근처의 점.
    const point = { lat: 37.5105, lng: 127.005 }
    const result = nearestPointOnPolyline(point, decodedPoints)
    expect(result).not.toBeNull()
    expect(result!.distanceMeters).toBeGreaterThan(0)
    expect(result!.distanceMeters).toBeLessThan(100)
  })

  it('점이 폴리라인 위에 있으면 거리가 0에 가깝다', () => {
    const decodedPoints = [
      { lat: 37.5, lng: 127.0 },
      { lat: 37.51, lng: 127.0 },
    ]
    const onLine = { lat: 37.505, lng: 127.0 }
    const result = nearestPointOnPolyline(onLine, decodedPoints)
    expect(result!.distanceMeters).toBeLessThan(1)
  })

  it('점이 2개 미만이면 null을 돌려준다', () => {
    expect(nearestPointOnPolyline({ lat: 0, lng: 0 }, [{ lat: 0, lng: 0 }])).toBeNull()
  })
})

describe('attachRouteDeviation', () => {
  it('장소마다 _deviationM을 붙인다', () => {
    const decodedPoints = [
      { lat: 37.5, lng: 127.0 },
      { lat: 37.51, lng: 127.0 },
    ]
    const places = [
      { id: 'near', lat: 37.505, lng: 127.0001 },
      { id: 'far', lat: 37.505, lng: 127.01 },
    ]
    const result = attachRouteDeviation(places, decodedPoints)
    const near = result.find((p) => p.id === 'near')!
    const far = result.find((p) => p.id === 'far')!
    expect(near._deviationM).toBeLessThan(far._deviationM!)
  })

  it('route가 없으면 그대로 돌려준다', () => {
    const places = [{ id: 'a', lat: 1, lng: 1 }]
    expect(attachRouteDeviation(places, null)).toBe(places)
  })
})
