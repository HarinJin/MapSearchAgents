// POST /api/client-report — 자가 점검 보고(발주서 7절). 같은 오류는 묶어서 한 번만,
// 분당 60건 이하로 보낸다(넘으면 서버가 429). 보고 실패는 흐름을 막지 않는다.

import type { ClientReportPayload, ClientReportResult } from './types'

const MAX_PER_MINUTE = 60
const WINDOW_MS = 60_000
const MAX_CHECKS = 50
const MAX_ERRORS = 20
const MAX_FIELD_LENGTH = 500

const sentTimestamps: number[] = []
const seenErrorSignatures = new Set<string>()

function withinRateLimit(): boolean {
  const now = Date.now()
  while (sentTimestamps.length && now - sentTimestamps[0] > WINDOW_MS) sentTimestamps.shift()
  return sentTimestamps.length < MAX_PER_MINUTE
}

function truncate(value: string): string {
  return value.length > MAX_FIELD_LENGTH ? `${value.slice(0, MAX_FIELD_LENGTH)}…` : value
}

/** 같은 세션에서 이미 보낸 오류 문구는 다시 보내지 않는다. */
function dedupeErrors(errors: string[]): string[] {
  const result: string[] = []
  for (const raw of errors) {
    const sig = truncate(raw)
    if (seenErrorSignatures.has(sig)) continue
    seenErrorSignatures.add(sig)
    result.push(sig)
  }
  return result
}

export async function sendClientReport(payload: ClientReportPayload): Promise<ClientReportResult | null> {
  const dedupedErrors = dedupeErrors(payload.errors)
  if (payload.checks.length === 0 && dedupedErrors.length === 0) {
    // 새로 보고할 것이 없으면 보내지 않는다(같은 오류 중복 방지).
    return null
  }
  if (!withinRateLimit()) {
    return null
  }

  sentTimestamps.push(Date.now())

  const body: ClientReportPayload = {
    turnId: payload.turnId,
    page: payload.page,
    checks: payload.checks.slice(0, MAX_CHECKS),
    errors: dedupedErrors.slice(0, MAX_ERRORS),
  }

  try {
    const res = await fetch('/api/client-report', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    if (!res.ok) return { ok: false, stored: false }
    return (await res.json()) as ClientReportResult
  } catch {
    // 보고 실패는 화면 흐름을 막지 않는다(발주서 7절).
    return null
  }
}

/** 단위 시험에서 모듈 전역 상태(전송 시각·중복 방지 집합)를 초기화한다. */
export function resetReportThrottleForTests(): void {
  sentTimestamps.length = 0
  seenErrorSignatures.clear()
}
