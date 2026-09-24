// 표시 누락 점검 (README 7절 6행, 개발 모드 전용): 받은 데이터 필드 중 화면이 그렸다고
// 등록하지 않은 것의 목록. "수집했으면 반드시 표시한다"(루트 CLAUDE.md 결과 통합 규칙 7).

export function extractPresentFields(obj: Record<string, unknown>): string[] {
  return Object.entries(obj)
    .filter(([, v]) => v != null && v !== '' && !(Array.isArray(v) && v.length === 0))
    .map(([k]) => k)
}

export interface DisplayCoverageResult {
  missing: string[]
}

/** renderedFields는 부품이 "이 필드는 내가 그린다"고 등록해 둔 목록이다(2차 조립). */
export function computeDisplayCoverage(receivedFields: string[], renderedFields: Set<string> | string[]): DisplayCoverageResult {
  const renderedSet = renderedFields instanceof Set ? renderedFields : new Set(renderedFields)
  return { missing: receivedFields.filter((f) => !renderedSet.has(f)) }
}
