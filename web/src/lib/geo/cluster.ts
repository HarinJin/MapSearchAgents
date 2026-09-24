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
