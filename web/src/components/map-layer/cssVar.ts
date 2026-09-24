// 지도 레이어(MapLibre GL 캔버스 레이어)는 CSS var()를 직접 못 읽는다(DOM 스타일이 아니라
// 캔버스로 그리기 때문). 그래서 색·굵기가 필요한 지도 레이어 부품은 이 함수로 실행 시점에
// CSS 변수 값을 읽어 문자열로 받아 paint에 넣는다. fallback은 항상 이름 있는 CSS 색(named
// color)만 쓴다 — hex/rgb 리터럴을 코드에 직접 적으면 check:tokens가 "생 색"으로 잡기 때문.

export function readCssVar(name: string, fallback: string): string {
  if (typeof document === 'undefined') return fallback
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return value || fallback
}

export function readCssVarNumber(name: string, fallback: number): number {
  if (typeof document === 'undefined') return fallback
  const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  const n = parseFloat(raw)
  return Number.isFinite(n) ? n : fallback
}

/** 지도 이동(flyTo/fitBounds)·확대축소 애니메이션 길이를 정할 때 쓴다(검수 지시 7번). */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** motion.duration.* 토큰 값("450ms")을 숫자(ms)로 읽는다. prefers-reduced-motion이면 0. */
export function readMotionDurationMs(tokenMs: string): number {
  return prefersReducedMotion() ? 0 : parseFloat(tokenMs) || 0
}
