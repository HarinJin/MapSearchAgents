// 점검 결과를 POST /api/client-report로 묶어 보낸다(README 7절). reportClient가
// 중복 제거·분당 60건 제한을 이미 맡고 있으니 여기서는 모양만 만든다.

import { sendClientReport } from '../api/reportClient'

import type { ClientReportCheck, ClientReportResult } from '../api/types'

export function toClientCheck(id: string, expected: unknown, actual: unknown): ClientReportCheck {
  return { id, expected, actual, ok: JSON.stringify(expected) === JSON.stringify(actual) }
}

export interface SelfCheckReportInput {
  turnId: string
  page?: string
  checks: ClientReportCheck[]
  errors: string[]
  /** 개발 모드면 실패한 점검을 콘솔에도 남긴다(README 7절 "개수" 행: 개발 모드 경고 + 보고). */
  devMode?: boolean
}

export async function runSelfCheckReport(input: SelfCheckReportInput): Promise<ClientReportResult | null> {
  if (input.devMode) {
    const failed = input.checks.filter((c) => !c.ok)
    if (failed.length) {
      // eslint-disable-next-line no-console
      console.warn('[self-check] 실패한 점검', failed)
    }
  }
  return sendClientReport({ turnId: input.turnId, page: input.page, checks: input.checks, errors: input.errors })
}
