// 20m 묶음 시험 (발주서 6절 시험 목록).

import { describe, expect, it } from 'vitest'

import { clusterByProximity, computeMarkerPositions } from './cluster'

describe('clusterByProximity', () => {
  it('20m 이내 점들을 하나의 묶음으로 만든다', () => {
    // 위도 1도 ≈ 111320m이므로 0.0001도 ≈ 11.1m.
    const points = [
      { id: 'a', lat: 37.5, lng: 127.0 },
      { id: 'b', lat: 37.5001, lng: 127.0 }, // a에서 약 11m
      { id: 'c', lat: 37.503, lng: 127.0 }, // a에서 약 333m — 멀리 떨어짐
    ]
    const clusters = clusterByProximity(points, 20)
    expect(clusters).toHaveLength(2)
    const withTwo = clusters.find((c) => c.length === 2)
    expect(withTwo?.map((p) => p.id).sort()).toEqual(['a', 'b'])
  })

  it('20m를 넘으면 묶이지 않는다', () => {
    const points = [
      { id: 'a', lat: 37.5, lng: 127.0 },
      { id: 'b', lat: 37.5003, lng: 127.0 }, // 약 33m
    ]
    const clusters = clusterByProximity(points, 20)
    expect(clusters).toHaveLength(2)
  })
})

describe('computeMarkerPositions', () => {
  it('혼자인 장소는 원래 좌표를 그대로 쓴다', () => {
    const positions = computeMarkerPositions([{ id: 'a', lat: 37.5, lng: 127.0 }])
    expect(positions.a).toEqual({ lat: 37.5, lng: 127.0, clusterSize: 1, clusterMembers: [{ id: 'a', lat: 37.5, lng: 127.0 }] })
  })

  it('묶인 장소는 부채꼴로 벌어진 좌표를 받고, 서로 다른 자리를 차지한다', () => {
    const points = [
      { id: 'a', lat: 37.5, lng: 127.0 },
      { id: 'b', lat: 37.5001, lng: 127.0 },
    ]
    const positions = computeMarkerPositions(points, 20)
    expect(positions.a.clusterSize).toBe(2)
    expect(positions.b.clusterSize).toBe(2)
    // 2개짜리 묶음은 좌우(경도 방향)로 벌어진다 — 같은 자리에 겹치지 않는다.
    expect(positions.a.lng).not.toBe(positions.b.lng)
    expect(positions.a.lat).not.toBe(37.5)
  })
})
