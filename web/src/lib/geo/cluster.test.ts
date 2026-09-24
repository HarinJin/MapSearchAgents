// 20m 묶음 시험 (발주서 6절 시험 목록).

import { describe, expect, it } from 'vitest'

import { clusterByProximity, clusterByScreenProximity, computeMarkerPositions, groupByProximity, groupByScreenProximity } from './cluster'

import type { ScreenPoint } from './cluster'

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

describe('groupByProximity', () => {
  it('묶음마다 중심 좌표 하나만 돌려준다(마커 중복 방지)', () => {
    const points = [
      { id: 'a', lat: 37.5, lng: 127.0 },
      { id: 'b', lat: 37.5001, lng: 127.0 }, // a에서 약 11m
      { id: 'c', lat: 37.503, lng: 127.0 }, // 멀리 떨어짐
    ]
    const groups = groupByProximity(points, 20)
    expect(groups).toHaveLength(2)
    const merged = groups.find((g) => g.members.length === 2)!
    expect(merged.members.map((m) => m.id).sort()).toEqual(['a', 'b'])
    expect(merged.lat).toBeCloseTo((37.5 + 37.5001) / 2, 6)
    const alone = groups.find((g) => g.members.length === 1)!
    expect(alone.lat).toBe(37.503)
  })
})

// 테스트용 project 함수 — 지도 라이브러리 없이 "화면 픽셀"을 흉내 낸다. scale이 클수록
// "확대된(zoom-in)" 상태, scale이 작을수록 "축소된(zoom-out)" 상태를 뜻한다.
function fakeProject(scale: number): (p: { lat: number; lng: number }) => ScreenPoint {
  return (p) => ({ x: p.lng * scale, y: p.lat * scale })
}

describe('clusterByScreenProximity', () => {
  it('20m 이내는 화면이 아무리 벌어져 있어도(확대돼 있어도) 항상 묶인다', () => {
    const points = [
      { id: 'a', lat: 37.5, lng: 127.0 },
      { id: 'b', lat: 37.5001, lng: 127.0 }, // 약 11m
    ]
    // scale을 아주 크게 줘서 두 점의 화면 픽셀 거리가 threshold(36px)를 훨씬 넘게 만든다.
    const clusters = clusterByScreenProximity(points, fakeProject(5_000_000), 36, 20)
    expect(clusters).toHaveLength(1)
    expect(clusters[0]).toHaveLength(2)
  })

  it('20m를 넘는 곳도 화면에서 겹치면(축소돼 있으면) 묶인다', () => {
    const points = [
      { id: 'a', lat: 37.5, lng: 127.0 },
      { id: 'b', lat: 37.51, lng: 127.0 }, // 약 1.1km — 20m 훨씬 넘음
    ]
    // scale을 아주 작게 줘서 화면 픽셀 거리를 threshold 이내로 좁힌다(축소된 지도 흉내).
    const clusters = clusterByScreenProximity(points, fakeProject(20), 36, 20)
    expect(clusters).toHaveLength(1)
  })

  it('20m를 넘고 화면에서도 멀면(확대돼 있으면) 묶이지 않는다', () => {
    const points = [
      { id: 'a', lat: 37.5, lng: 127.0 },
      { id: 'b', lat: 37.51, lng: 127.0 }, // 약 1.1km
    ]
    const clusters = clusterByScreenProximity(points, fakeProject(5_000_000), 36, 20)
    expect(clusters).toHaveLength(2)
  })
})

describe('groupByScreenProximity', () => {
  it('줌(스케일)이 바뀌면 같은 두 점도 묶였다 안 묶였다 한다', () => {
    const points = [
      { id: 'a', lat: 37.5, lng: 127.0 },
      { id: 'b', lat: 37.51, lng: 127.0 },
    ]
    const zoomedOut = groupByScreenProximity(points, fakeProject(20), 36, 20)
    expect(zoomedOut).toHaveLength(1)
    expect(zoomedOut[0].members).toHaveLength(2)

    const zoomedIn = groupByScreenProximity(points, fakeProject(5_000_000), 36, 20)
    expect(zoomedIn).toHaveLength(2)
    expect(zoomedIn.every((g) => g.members.length === 1)).toBe(true)
  })
})
