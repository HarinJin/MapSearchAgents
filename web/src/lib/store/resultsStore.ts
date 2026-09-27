// 카드 뭉치(zustand): 목록 순서·찜·넘김·결정·정렬·묶음 펼치기.
// 동작은 web/wireframes/map-shell.html의 state.queue/next()/focusPlace()/
// openCluster()/closeCluster()와 같게 맞춘다(docs/frontend-build-spec.md 6절 7번,
// docs/redesign-plan-2026-09-24.md 11-2-1절 "찜만 해 두고 나중에 1곳을 결정").

import { create } from 'zustand'

export type SortKey = 'recommended' | 'distance' | 'rating'
export type ResultsDistanceMode = 'radius' | 'route' | 'point_travel'

export interface SortablePlace {
  id: string
  distance?: number | null
  travelDistance?: number | null
  distanceFromStart?: number | null
  rating?: number | null
}

export interface ClusterState {
  clusterId: string
  memberIds: string[]
  /** 묶음을 열기 전 남아 있던 큐 — 닫으면 그 뒤에 이어 붙인다(closeCluster). */
  savedQueue: string[]
}

function distanceValue(p: SortablePlace, distanceMode: ResultsDistanceMode): number {
  if (distanceMode === 'point_travel') return p.travelDistance ?? Infinity
  if (distanceMode === 'route') return p.distanceFromStart ?? Infinity
  return p.distance ?? Infinity
}

/** 추천순(원래 순서)/거리순(검색 방식에 맞는 거리 필드)/평점순. */
export function sortPlaceIds(places: SortablePlace[], sort: SortKey, distanceMode: ResultsDistanceMode): string[] {
  if (sort === 'distance') {
    return [...places].sort((a, b) => distanceValue(a, distanceMode) - distanceValue(b, distanceMode)).map((p) => p.id)
  }
  if (sort === 'rating') {
    return [...places].sort((a, b) => (b.rating ?? -Infinity) - (a.rating ?? -Infinity)).map((p) => p.id)
  }
  return places.map((p) => p.id)
}

function computeTopIndex(order: string[], queue: string[]): number {
  if (!queue.length) return -1
  return order.indexOf(queue[0])
}

export interface RestoreSnapshot {
  order: string[]
  liked: string[]
  passed: string[]
  chosen: string | null
  sort: SortKey
  /** 기록에서 펼친 뒤에도 정렬 전환이 계속 맞게 동작하도록 place 원본을 같이 넘긴다(선택). */
  places?: SortablePlace[]
  distanceMode?: ResultsDistanceMode
}

export interface ResultsState {
  /** 목록창(ResultsListPanel)에 보여줄 전체 순서 — 정렬 결과, 결정 여부와 무관하게 고정. */
  order: string[]
  /** 카드 뭉치(ResultsSwipeDeck) 순서 — 결정되면 앞에서 빠지고, 목록 줄을 누르면 맨 앞으로 온다. */
  queue: string[]
  /** order 안에서 지금 큐 맨 위 카드의 위치. 큐가 비면 -1. */
  topIndex: number
  liked: string[]
  passed: string[]
  chosen: string | null
  sort: SortKey
  cluster: ClusterState | null

  _places: SortablePlace[]
  _distanceMode: ResultsDistanceMode

  /** 새 턴의 places가 도착하면 부른다 — 찜·넘김·묶음까지 전부 초기화. */
  setPlaces(places: SortablePlace[], distanceMode?: ResultsDistanceMode): void
  setSort(sort: SortKey): void
  like(id: string): void
  pass(id: string): void
  choose(id: string): void
  /** 결정을 물리고 찜 목록으로 돌아간다(와이어프레임 map-shell.html의 "다시 고르기"). */
  unchoose(): void
  /** "카드 다시 넘겨 보기" — 찜/넘김 기록은 남긴 채 큐를 order 전체로 되돌린다. */
  reopenQueue(): void
  /** 목록 줄·마커를 누르면 그 카드가 카드 뭉치 맨 위로 온다(이미 넘긴 카드면 다시 넣는다). */
  selectRow(id: string): void
  openCluster(clusterId: string, memberIds: string[]): void
  closeCluster(): void
  reset(): void
  /** 기록에서 펼칠 때 — API를 다시 부르지 않고 저장해 둔 결정을 그대로 되살린다. */
  restore(saved: RestoreSnapshot): void
  topId(): string | null
}

export const useResultsStore = create<ResultsState>((set, get) => ({
  order: [],
  queue: [],
  topIndex: -1,
  liked: [],
  passed: [],
  chosen: null,
  sort: 'recommended',
  cluster: null,

  _places: [],
  _distanceMode: 'radius',

  setPlaces(places, distanceMode = 'radius') {
    // 턴이 바뀌면 정렬 선호까지 포함해 전부 초기화한다(발주서 6절 7번).
    const sort: SortKey = 'recommended'
    const order = sortPlaceIds(places, sort, distanceMode)
    set({
      _places: places,
      _distanceMode: distanceMode,
      sort,
      order,
      queue: [...order],
      topIndex: order.length ? 0 : -1,
      liked: [],
      passed: [],
      chosen: null,
      cluster: null,
    })
  },

  setSort(sort) {
    set((s) => {
      const order = sortPlaceIds(s._places, sort, s._distanceMode)
      const decided = new Set([...s.liked, ...s.passed, ...(s.chosen ? [s.chosen] : [])])
      const queue = order.filter((id) => !decided.has(id))
      return { sort, order, queue, topIndex: computeTopIndex(order, queue) }
    })
  },

  like(id) {
    set((s) => {
      if (s.chosen || s.queue[0] !== id) return {}
      const queue = s.queue.slice(1)
      const liked = s.liked.includes(id) ? s.liked : [...s.liked, id]
      const passed = s.passed.filter((x) => x !== id)
      return { queue, liked, passed, topIndex: computeTopIndex(s.order, queue) }
    })
  },

  pass(id) {
    set((s) => {
      if (s.chosen || s.queue[0] !== id) return {}
      const queue = s.queue.slice(1)
      const passed = s.liked.includes(id) || s.passed.includes(id) ? s.passed : [...s.passed, id]
      return { queue, passed, topIndex: computeTopIndex(s.order, queue) }
    })
  },

  choose(id) {
    set((s) => (s.liked.includes(id) ? { chosen: id } : {}))
  },

  unchoose() {
    set({ chosen: null })
  },

  reopenQueue() {
    set((s) => {
      const queue = s.order.filter((id) => id !== s.chosen)
      return { queue, topIndex: computeTopIndex(s.order, queue) }
    })
  },

  selectRow(id) {
    set((s) => {
      // 이미 넘긴(찜·다음) 장소의 마커를 다시 눌러도 그 카드를 다시 보여준다 — 카드는 이제
      // 마커를 눌러야 뜨므로(하린 지시 2026-09-27), 누른 곳과 다른 카드가 뜨면 안 된다.
      if (s.chosen || !s.order.includes(id)) return {}
      const queue = [id, ...s.queue.filter((x) => x !== id)]
      return { queue, topIndex: computeTopIndex(s.order, queue) }
    })
  },

  openCluster(clusterId, memberIds) {
    set((s) => {
      if (s.chosen || s.cluster) return {}
      const savedQueue = s.queue.filter((id) => !memberIds.includes(id))
      let queue = memberIds.filter((id) => !s.liked.includes(id) && !s.passed.includes(id))
      if (!queue.length) queue = [...memberIds]
      return {
        cluster: { clusterId, memberIds, savedQueue },
        queue,
        topIndex: computeTopIndex(s.order, queue),
      }
    })
  },

  closeCluster() {
    set((s) => {
      if (!s.cluster) return {}
      const queue = [...s.cluster.savedQueue, ...s.queue]
      return { cluster: null, queue, topIndex: computeTopIndex(s.order, queue) }
    })
  },

  reset() {
    set({
      order: [],
      queue: [],
      topIndex: -1,
      liked: [],
      passed: [],
      chosen: null,
      sort: 'recommended',
      cluster: null,
      _places: [],
      _distanceMode: 'radius',
    })
  },

  restore(saved) {
    const queue = saved.order.filter((id) => !saved.liked.includes(id) && !saved.passed.includes(id) && id !== saved.chosen)
    set({
      order: saved.order,
      queue,
      topIndex: computeTopIndex(saved.order, queue),
      liked: saved.liked,
      passed: saved.passed,
      chosen: saved.chosen,
      sort: saved.sort,
      cluster: null,
      _places: saved.places ?? [],
      _distanceMode: saved.distanceMode ?? 'radius',
    })
  },

  topId() {
    return get().queue[0] ?? null
  },
}))
