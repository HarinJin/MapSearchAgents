// IndexedDB 얇은 저장소(idb-keyval). 브라우저 안에서만 처리하고 서버는 건드리지 않는다
// (계획서 2-6절 "저장 위치"). 최근 20개 + 즐겨찾기 규칙은 historyStore.ts가 맡는다.

import { clear, createStore, del, get, keys, set } from 'idb-keyval'

import type { HistoryEntry } from './types'

export const historyDb = createStore('map-search-history', 'turns')

export async function dbGet(id: string): Promise<HistoryEntry | undefined> {
  return get<HistoryEntry>(id, historyDb)
}

export async function dbSet(entry: HistoryEntry): Promise<void> {
  await set(entry.id, entry, historyDb)
}

export async function dbDelete(id: string): Promise<void> {
  await del(id, historyDb)
}

export async function dbKeys(): Promise<string[]> {
  const ks = await keys(historyDb)
  return ks.map((k) => String(k))
}

export async function dbClear(): Promise<void> {
  await clear(historyDb)
}
