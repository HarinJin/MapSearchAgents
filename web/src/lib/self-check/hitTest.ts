// "누름 검사"(수정 발주 2단계, 감독 지적): 화면이 그려진 뒤 보이는 button·a·[role=button]의
// 중앙을 elementFromPoint로 실제로 찍어 봐서 자기 자신(또는 자손)이 잡히는지 확인한다.
// 키보드·프로그램(JS) 클릭 시험은 실제 히트테스트를 건너뛰기 때문에, 안 보이는 오버레이가
// 버튼을 가로막는 문제(이번 치명 결함)를 못 잡는다 — 이 검사는 그 사각지대를 메운다.

export type HitTestFailureReason = 'no-element-at-point' | 'different-element' | 'outside-viewport'

export interface HitTestFailure {
  /** 실패한 요소를 사람이 알아볼 수 있게 설명한 문자열(aria-label 우선, 없으면 글자). */
  selector: string
  reason: HitTestFailureReason
}

function describeElement(el: Element): string {
  const label = el.getAttribute('aria-label') || el.textContent?.trim().slice(0, 30) || el.tagName.toLowerCase()
  return `${el.tagName.toLowerCase()}[${label}]`
}

/**
 * 가로 스크롤 줄(추천 카드 줄, 찜 목록 캐러셀 등) 안에서 지금 당장 스크롤되어 안 보이는
 * 버튼을 "가려짐"으로 잘못 잡는 문제(수정 발주 2단계 검증에서 재현 — 찜 13곳을 가로로 늘어
 * 놓은 줄에서 스크롤 밖 버튼이 전부 실패로 잡혀 알림이 수십 개 쌓였다) 방지. 스크롤 가능한
 * 조상(overflow가 보이는 전부를 못 담는) 중 하나라도 요소 중심점을 못 담으면 "지금은 스크롤로
 * 가려짐 — 원래부터 안 보이는 게 목적"으로 보고 건너뛴다(elementFromPoint 검사 자체를 스킵).
 */
function isClippedByScrollableAncestor(el: HTMLElement, cx: number, cy: number): boolean {
  let node: HTMLElement | null = el.parentElement
  while (node) {
    const style = getComputedStyle(node)
    const scrollsX = /(auto|scroll)/.test(style.overflowX) && node.scrollWidth > node.clientWidth + 1
    const scrollsY = /(auto|scroll)/.test(style.overflowY) && node.scrollHeight > node.clientHeight + 1
    if (scrollsX || scrollsY) {
      const r = node.getBoundingClientRect()
      if (cx < r.left || cx > r.right || cy < r.top || cy > r.bottom) return true
    }
    node = node.parentElement
  }
  return false
}

/**
 * 지금은 일부러 안 보이게 해 둔 요소(좁은 화면에서 시트가 열리면 카드 뭉치를
 * visibility:hidden으로 잠깐 숨기는 경우 등)는 실패가 아니다 — elementFromPoint는
 * visibility:hidden·aria-hidden 요소를 원래 건너뛰므로, "가려짐"이 아니라 "이 요소가
 * 지금은 의도적으로 숨어 있다"는 뜻이다(검증 지적 2026-09-25 6번 — 시트 열림 상태에서
 * 진짜 문제처럼 알림이 떴다).
 */
function isIntentionallyHidden(el: HTMLElement): boolean {
  let node: HTMLElement | null = el
  while (node) {
    const style = getComputedStyle(node)
    if (style.visibility === 'hidden' || style.display === 'none' || parseFloat(style.opacity) === 0) return true
    if (node.getAttribute('aria-hidden') === 'true') return true
    node = node.parentElement
  }
  return false
}

export interface HitTestOptions {
  /** 검사 대상 선택자. 기본은 버튼·링크·role=button. */
  selector?: string
  root?: ParentNode
}

/**
 * 보이는 상호작용 요소의 중앙을 elementFromPoint로 찍어, 그 자신이나 자손이 맞는지 본다.
 * 크기가 0이거나 화면 밖에 있는 요소는 건너뛴다(원래 안 보이는 게 목적인 요소이므로).
 */
export function runHitTestCheck(options: HitTestOptions = {}): HitTestFailure[] {
  if (typeof document === 'undefined') return []
  const root = options.root ?? document
  const selector = options.selector ?? 'button, a[href], [role="button"]'
  const failures: HitTestFailure[] = []

  const elements = root.querySelectorAll<HTMLElement>(selector)
  elements.forEach((el) => {
    const rect = el.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) return
    if (isIntentionallyHidden(el)) return
    const cx = rect.left + rect.width / 2
    const cy = rect.top + rect.height / 2
    if (cx < 0 || cy < 0 || cx > window.innerWidth || cy > window.innerHeight) return
    if (isClippedByScrollableAncestor(el, cx, cy)) return

    const hit = document.elementFromPoint(cx, cy)
    if (!hit) {
      failures.push({ selector: describeElement(el), reason: 'no-element-at-point' })
      return
    }
    if (hit !== el && !el.contains(hit) && !hit.contains(el)) {
      failures.push({ selector: describeElement(el), reason: 'different-element' })
    }
  })

  return failures
}
