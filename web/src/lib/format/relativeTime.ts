// "N시간 전" 상대 시각. 기록 펼치기(HistoryTurnItem)에서 "3시간 전 결과"처럼 쓴다
// (docs/frontend-build-spec.md 6절, 계획서 2-6절).

export function formatRelativeTime(fromMs: number, nowMs: number = Date.now()): string {
  const diffMs = Math.max(0, nowMs - fromMs)
  const minutes = Math.floor(diffMs / 60_000)
  if (minutes < 1) return '방금 전'
  if (minutes < 60) return `${minutes}분 전`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}시간 전`
  const days = Math.floor(hours / 24)
  return `${days}일 전`
}
