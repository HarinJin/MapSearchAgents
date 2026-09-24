// 20m 이내 마커 묶음. app/public/app.js clusterByProximity()/computeMarkerPositions()를
// 그대로 옮겼다(발주서 6절 시험 목록의 "20m 묶음").

import { haversineMeters } from './distance'

import type { LatLng } from './distance'

export const CLUSTER_THRESHOLD_M = 20

export interface ClusterablePoint extends LatLng {
  id: string
}

/** thresholdMeters 이내로 모여 있는 점들을 하나의 묶음으로 만든다. */
export function clusterByProximity<T extends ClusterablePoint>(points: T[], thresholdMeters: number): T[][] {
  const used = new Set<string>()
  const clusters: T[][] = []

  points.forEach((p, i) => {
    if (used.has(p.id)) return
    const cluster: T[] = [p]
    used.add(p.id)
    points.forEach((q, j) => {
      if (i === j || used.has(q.id)) return
      if (haversineMeters(p, q) <= thresholdMeters) {
        cluster.push(q)
        used.add(q.id)
      }
    })
    clusters.push(cluster)
  })

  return clusters
}

export interface MarkerPosition<T> {
  lat: number
  lng: number
  clusterSize: number
  clusterMembers: T[]
}

/** id별 렌더링 좌표(묶이면 부채꼴로 벌어진 좌표)를 돌려준다. */
export function computeMarkerPositions<T extends ClusterablePoint>(
  points: T[],
  thresholdMeters: number = CLUSTER_THRESHOLD_M,
): Record<string, MarkerPosition<T>> {
  const clusters = clusterByProximity(points, thresholdMeters)
  const positions: Record<string, MarkerPosition<T>> = {}

  clusters.forEach((cluster) => {
    if (cluster.length === 1) {
      const p = cluster[0]
      positions[p.id] = { lat: p.lat, lng: p.lng, clusterSize: 1, clusterMembers: cluster }
      return
    }
    const lat0 = cluster.reduce((sum, p) => sum + p.lat, 0) / cluster.length
    const lng0 = cluster.reduce((sum, p) => sum + p.lng, 0) / cluster.length
    const ringRadius = 15 + cluster.length * 3
    cluster.forEach((p, idx) => {
      const angle = (2 * Math.PI * idx) / cluster.length - Math.PI / 2
      const dLat = (ringRadius * Math.cos(angle)) / 111320
      const dLng = (ringRadius * Math.sin(angle)) / (111320 * Math.cos((lat0 * Math.PI) / 180))
      positions[p.id] = { lat: lat0 + dLat, lng: lng0 + dLng, clusterSize: cluster.length, clusterMembers: cluster }
    })
  })

  return positions
}

// ---------------------------------------------------------------------------
// 화면 픽셀 기준 묶음 — 지도 확대·축소 때마다 다시 계산한다(수정 2단계: 감독 지적
// "마커 묶음은 화면 픽셀 기준으로, 줌마다 다시 계산"). 20m 이내는 최소 기준으로 유지해
// 줌과 상관없이 항상 묶는다(발주서 3-4 "20m 이내 겹치면 묶음").
// ---------------------------------------------------------------------------

export interface ScreenPoint {
  x: number
  y: number
}

/** 지도 인스턴스의 project(lngLat)를 감싼 함수. lib/geo는 지도 라이브러리를 모른다 —
 * 화면(MapScreen)이 `(p) => map.project([p.lng, p.lat])`처럼 넘겨준다. */
export type ProjectFn = (point: LatLng) => ScreenPoint

/**
 * 화면에서 thresholdPx 이내로 겹치는 점을 묶는다. 20m(minMeters) 이내는 화면 거리와
 * 상관없이 항상 묶는다 — 아주 멀리 확대해도 실제로 붙어 있는 곳은 계속 하나로 보이게.
 */
export function clusterByScreenProximity<T extends ClusterablePoint>(
  points: T[],
  project: ProjectFn,
  thresholdPx: number = 36,
  minMeters: number = CLUSTER_THRESHOLD_M,
): T[][] {
  const used = new Set<string>()
  const clusters: T[][] = []
  const projected = new Map<string, ScreenPoint>(points.map((p) => [p.id, project(p)]))

  points.forEach((p, i) => {
    if (used.has(p.id)) return
    const cluster: T[] = [p]
    used.add(p.id)
    const pProj = projected.get(p.id)!
    points.forEach((q, j) => {
      if (i === j || used.has(q.id)) return
      if (haversineMeters(p, q) <= minMeters) {
        cluster.push(q)
        used.add(q.id)
        return
      }
      const qProj = projected.get(q.id)!
      const pxDist = Math.hypot(pProj.x - qProj.x, pProj.y - qProj.y)
      if (pxDist <= thresholdPx) {
        cluster.push(q)
        used.add(q.id)
      }
    })
    clusters.push(cluster)
  })

  return clusters
}

export interface ClusterGroup<T> {
  /** 묶음 대표 좌표 — 구성원의 중심(centroid). 마커는 묶음당 이 좌표에 하나만 그린다. */
  lat: number
  lng: number
  members: T[]
}

function centroidOf<T extends ClusterablePoint>(members: T[]): { lat: number; lng: number } {
  return {
    lat: members.reduce((sum, p) => sum + p.lat, 0) / members.length,
    lng: members.reduce((sum, p) => sum + p.lng, 0) / members.length,
  }
}

/**
 * clusterByProximity(미터 기준)를 묶음당 1개(centroid) 좌표로 정리한 결과.
 * computeMarkerPositions의 id별 부채꼴 좌표와 달리, 묶음 마커를 "묶음당 하나"만
 * 그려야 하는 지도 렌더링에 바로 쓸 수 있는 모양이다.
 */
export function groupByProximity<T extends ClusterablePoint>(points: T[], thresholdMeters: number = CLUSTER_THRESHOLD_M): ClusterGroup<T>[] {
  return clusterByProximity(points, thresholdMeters).map((members) => ({ ...centroidOf(members), members }))
}

/** groupByProximity의 화면 픽셀 기준 버전 — 줌이 바뀔 때마다 project로 다시 계산한다. */
export function groupByScreenProximity<T extends ClusterablePoint>(
  points: T[],
  project: ProjectFn,
  thresholdPx: number = 36,
  minMeters: number = CLUSTER_THRESHOLD_M,
): ClusterGroup<T>[] {
  return clusterByScreenProximity(points, project, thresholdPx, minMeters).map((members) => ({ ...centroidOf(members), members }))
}
