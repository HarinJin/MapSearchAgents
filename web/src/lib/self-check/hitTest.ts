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
    const cx = rect.left + rect.width / 2
    const cy = rect.top + rect.height / 2
    if (cx < 0 || cy < 0 || cx > window.innerWidth || cy > window.innerHeight) return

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
