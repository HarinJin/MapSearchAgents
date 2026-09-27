// 카드 뭉치 시험: 찜·넘김·묶음 펼치고 돌아가기(발주서 6절 시험 목록).

import { beforeEach, describe, expect, it } from 'vitest'

import { useResultsStore } from './resultsStore'

import type { SortablePlace } from './resultsStore'

const PLACES: SortablePlace[] = [
  { id: 'a', distance: 100, rating: 4.5 },
  { id: 'b', distance: 50, rating: 4.8 },
  { id: 'c', distance: 200, rating: 3.9 },
  { id: 'd', distance: 20, rating: 4.1 },
]

beforeEach(() => {
  useResultsStore.getState().reset()
  useResultsStore.getState().setPlaces(PLACES, 'radius')
})

describe('찜(like)·넘김(pass)', () => {
  it('맨 위 카드만 찜/넘김할 수 있고, 큐가 한 칸씩 줄어든다', () => {
    const store = useResultsStore.getState()
    expect(store.queue).toEqual(['a', 'b', 'c', 'd'])
    expect(store.topId()).toBe('a')

    useResultsStore.getState().pass('b') // 맨 위가 아니므로 무시
    expect(useResultsStore.getState().queue).toEqual(['a', 'b', 'c', 'd'])

    useResultsStore.getState().like('a')
    expect(useResultsStore.getState().liked).toEqual(['a'])
    expect(useResultsStore.getState().queue).toEqual(['b', 'c', 'd'])
    expect(useResultsStore.getState().topIndex).toBe(1) // order[1] === 'b'

    useResultsStore.getState().pass('b')
    expect(useResultsStore.getState().passed).toEqual(['b'])
    expect(useResultsStore.getState().queue).toEqual(['c', 'd'])
  })
})

describe('결정(choose)', () => {
  it('찜한 곳 중에서만 결정할 수 있다', () => {
    useResultsStore.getState().choose('c') // 아직 찜 안 함 -> 무시
    expect(useResultsStore.getState().chosen).toBeNull()

    useResultsStore.getState().like('a')
    useResultsStore.getState().choose('a')
    expect(useResultsStore.getState().chosen).toBe('a')
  })
})

describe('목록 줄 선택(selectRow)', () => {
  it('선택한 카드가 카드 뭉치 맨 위로 온다', () => {
    useResultsStore.getState().selectRow('c')
    expect(useResultsStore.getState().queue).toEqual(['c', 'a', 'b', 'd'])
    expect(useResultsStore.getState().topId()).toBe('c')
    // order(목록창 순서)는 그대로 유지된다.
    expect(useResultsStore.getState().order).toEqual(['a', 'b', 'c', 'd'])
  })

  it('이미 넘긴 카드를 다시 고르면 그 카드가 다시 맨 위로 온다', () => {
    useResultsStore.getState().pass('a')
    useResultsStore.getState().selectRow('a')
    expect(useResultsStore.getState().topId()).toBe('a')
    expect(useResultsStore.getState().queue).toEqual(['a', 'b', 'c', 'd'])
  })

  it('이미 결정된 뒤에는 선택해도 바뀌지 않는다', () => {
    useResultsStore.getState().like('a')
    useResultsStore.getState().choose('a')
    useResultsStore.getState().selectRow('c')
    expect(useResultsStore.getState().queue[0]).not.toBe('c')
  })
})

describe('묶음 펼치고 돌아가기(openCluster/closeCluster)', () => {
  it('묶음을 열면 그 구성원만 큐에 남고, 닫으면 원래 자리로 돌아간다', () => {
    useResultsStore.getState().openCluster('cluster-1', ['b', 'c'])
    expect(useResultsStore.getState().cluster?.clusterId).toBe('cluster-1')
    expect(useResultsStore.getState().queue).toEqual(['b', 'c'])

    useResultsStore.getState().like('b')
    expect(useResultsStore.getState().queue).toEqual(['c'])

    useResultsStore.getState().closeCluster()
    expect(useResultsStore.getState().cluster).toBeNull()
    // 묶음 밖에 있던 a, d 뒤에 묶음에서 아직 결정 안 된 c가 이어 붙는다(closeCluster).
    expect(useResultsStore.getState().queue).toEqual(['a', 'd', 'c'])
    expect(useResultsStore.getState().liked).toEqual(['b'])
  })
})

describe('정렬(sort)', () => {
  it('거리순으로 바꾸면 큐도 거리 오름차순으로 다시 정렬된다', () => {
    useResultsStore.getState().setSort('distance')
    expect(useResultsStore.getState().order).toEqual(['d', 'b', 'a', 'c'])
    expect(useResultsStore.getState().queue).toEqual(['d', 'b', 'a', 'c'])
  })

  it('이미 찜/넘김한 카드는 정렬을 바꿔도 큐로 돌아오지 않는다', () => {
    useResultsStore.getState().like('a')
    useResultsStore.getState().setSort('rating')
    const state = useResultsStore.getState()
    expect(state.order).toEqual(['b', 'a', 'd', 'c'])
    expect(state.queue).toEqual(['b', 'd', 'c'])
  })
})

describe('새 턴이 오면 초기화', () => {
  it('setPlaces를 다시 부르면 찜·넘김·묶음이 모두 비워진다', () => {
    useResultsStore.getState().like('a')
    useResultsStore.getState().setPlaces([{ id: 'x' }, { id: 'y' }], 'radius')
    const state = useResultsStore.getState()
    expect(state.liked).toEqual([])
    expect(state.order).toEqual(['x', 'y'])
    expect(state.queue).toEqual(['x', 'y'])
  })
})
