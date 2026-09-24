// 기록 시험: 최근 20개 한도, 즐겨찾기 유지, 펼칠 때 네트워크 0(발주서 6절 시험 목록).
// fake-indexeddb로 브라우저 IndexedDB를 흉내 낸다.

import 'fake-indexeddb/auto'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  HISTORY_MAX_ENTRIES,
  addHistoryEntry,
  clearHistoryForTests,
  getHistoryEntry,
  listHistoryEntries,
  toggleFavorite,
} from './historyStore'

import type { HistoryEntry } from './types'

function makeEntry(id: string, timestamp: number, favorite = false): HistoryEntry {
  return {
    id,
    message: `질문 ${id}`,
    timestamp,
    favorite,
    kind: 'search',
    understood: null,
    response: null,
    answer: null,
    recommendations: [],
    liked: [],
    passed: [],
    chosen: null,
    sort: 'recommended',
    guideUrl: null,
    reviewedPlaceIds: [],
  }
}

beforeEach(async () => {
  await clearHistoryForTests()
})

describe('최근 20개 한도', () => {
  it('21번째가 들어오면 즐겨찾기가 아닌 것 중 가장 오래된 것을 지운다', async () => {
    for (let i = 0; i < HISTORY_MAX_ENTRIES; i++) {
      await addHistoryEntry(makeEntry(`turn-${i}`, i))
    }
    let all = await listHistoryEntries()
    expect(all).toHaveLength(HISTORY_MAX_ENTRIES)

    await addHistoryEntry(makeEntry('turn-new', HISTORY_MAX_ENTRIES))
    all = await listHistoryEntries()
    expect(all).toHaveLength(HISTORY_MAX_ENTRIES)
    // 가장 오래된 turn-0이 지워졌어야 한다.
    expect(all.some((e) => e.id === 'turn-0')).toBe(false)
    expect(all.some((e) => e.id === 'turn-new')).toBe(true)
  })
})

describe('즐겨찾기는 세지도 지우지도 않는다', () => {
  it('즐겨찾기한 항목은 20개 집계에서 빠지고 오버플로에도 살아남는다', async () => {
    await addHistoryEntry(makeEntry('fav-old', 0, true))
    for (let i = 0; i < HISTORY_MAX_ENTRIES; i++) {
      await addHistoryEntry(makeEntry(`turn-${i}`, i + 1))
    }
    const all = await listHistoryEntries()
    // 즐겨찾기 1개 + 최근 20개 = 21개가 모두 남아 있어야 한다.
    expect(all).toHaveLength(HISTORY_MAX_ENTRIES + 1)
    expect(all.some((e) => e.id === 'fav-old')).toBe(true)
    expect(all.some((e) => e.id === 'turn-0')).toBe(true)
  })

  it('toggleFavorite으로 즐겨찾기를 걸면 그 뒤로는 오래돼도 지워지지 않는다', async () => {
    await addHistoryEntry(makeEntry('will-be-favorite', 0))
    await toggleFavorite('will-be-favorite')
    for (let i = 0; i < HISTORY_MAX_ENTRIES + 5; i++) {
      await addHistoryEntry(makeEntry(`turn-${i}`, i + 1))
    }
    const entry = await getHistoryEntry('will-be-favorite')
    expect(entry).toBeTruthy()
    expect(entry?.favorite).toBe(true)
  })
})

describe('펼치기는 네트워크를 부르지 않는다', () => {
  it('getHistoryEntry는 저장본만 읽고 fetch를 부르지 않는다', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    await addHistoryEntry(makeEntry('turn-x', 0))
    const entry = await getHistoryEntry('turn-x')
    expect(entry?.message).toBe('질문 turn-x')
    expect(fetchSpy).not.toHaveBeenCalled()
    fetchSpy.mockRestore()
  })
})

describe('저장 실패는 흐름을 막지 않는다', () => {
  it('addHistoryEntry는 예외 대신 {ok:false, error}를 돌려준다', async () => {
    const result = await addHistoryEntry(null as unknown as HistoryEntry)
    expect(result.ok).toBe(false)
    expect(typeof result.error).toBe('string')
  })
})
