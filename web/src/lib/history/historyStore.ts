// 질문 기록: 최근 20개(즐겨찾기 제외 집계) + 즐겨찾기는 세지도 지우지도 않는다
// (계획서 2-6절). 목록·펼치기는 API를 다시 부르지 않는다 — 저장본을 그대로 읽는다.
// 저장 실패는 오류를 돌려주고 흐름은 막지 않는다.

import { dbClear, dbDelete, dbGet, dbKeys, dbSet } from './db'

import type { HistoryEntry } from './types'

export const HISTORY_MAX_ENTRIES = 20

export interface HistoryWriteResult {
  ok: boolean
  error?: string
}

/** 새 턴이 끝나면 부른다. 실패해도 예외를 던지지 않고 결과 객체로 알린다. */
export async function addHistoryEntry(entry: HistoryEntry): Promise<HistoryWriteResult> {
  try {
    await dbSet(entry)
    await enforceHistoryLimit()
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}

/** 21번째 항목이 들어오면 즐겨찾기가 아닌 것 중 가장 오래된 것부터 지운다. */
async function enforceHistoryLimit(): Promise<void> {
  const all = await listHistoryEntries()
  const nonFavorite = all.filter((e) => !e.favorite).sort((a, b) => a.timestamp - b.timestamp)
  const overflow = nonFavorite.length - HISTORY_MAX_ENTRIES
  if (overflow <= 0) return
  for (let i = 0; i < overflow; i++) {
    await dbDelete(nonFavorite[i].id)
  }
}

/** 최신순(가장 최근 질문이 맨 앞)으로 돌려준다 — 접힌 기록이 지금 질문 위에 쌓이는 방향. */
export async function listHistoryEntries(): Promise<HistoryEntry[]> {
  const ids = await dbKeys()
  const entries = await Promise.all(ids.map((id) => dbGet(id)))
  return entries.filter((e): e is HistoryEntry => Boolean(e)).sort((a, b) => b.timestamp - a.timestamp)
}

/** 펼치기 — API 호출 없이 저장본을 그대로 읽는다. */
export async function getHistoryEntry(id: string): Promise<HistoryEntry | undefined> {
  return dbGet(id)
}

export async function toggleFavorite(id: string): Promise<HistoryWriteResult> {
  try {
    const entry = await dbGet(id)
    if (!entry) return { ok: false, error: '기록을 찾을 수 없습니다' }
    await dbSet({ ...entry, favorite: !entry.favorite })
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}

export async function deleteHistoryEntry(id: string): Promise<HistoryWriteResult> {
  try {
    await dbDelete(id)
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}

/** 단위 시험 전용 — 저장소를 통째로 비운다. */
export async function clearHistoryForTests(): Promise<void> {
  await dbClear()
}
