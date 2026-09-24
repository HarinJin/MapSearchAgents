// 영업 여부 표기. openNow: null은 "모름"이지 "닫음"이 아니다(발주서 8절 8번).

export type OpenStatus = 'open' | 'closed' | 'unknown'

export function getOpenStatus(openNow: boolean | null | undefined): OpenStatus {
  if (openNow === true) return 'open'
  if (openNow === false) return 'closed'
  return 'unknown'
}

export function formatOpenStatusLabel(openNow: boolean | null | undefined): string {
  const status = getOpenStatus(openNow)
  if (status === 'open') return '🟢 영업중'
  if (status === 'closed') return '🔴 영업종료'
  return '확인 안 됨'
}
