// 누름 검사 시험 — 안 보이는 오버레이가 버튼을 가로막는 경우를 잡아내는지 확인한다.
// jsdom은 실제 레이아웃을 계산하지 않으므로(getBoundingClientRect가 항상 0을 준다)
// elementFromPoint/getBoundingClientRect를 직접 흉내 내서 실제 브라우저 상황을 재현한다.

import { afterEach, describe, expect, it, vi } from 'vitest'

import { runHitTestCheck } from './hitTest'

function fakeRect(left: number, top: number, width: number, height: number): DOMRect {
  return {
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
    x: left,
    y: top,
    toJSON: () => ({}),
  }
}

afterEach(() => {
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

// jsdom은 elementFromPoint를 아예 구현하지 않는다 — 매 시험에서 새로 달아 준다.
function stubElementFromPoint(returnValue: Element | null) {
  document.elementFromPoint = vi.fn().mockReturnValue(returnValue)
}

describe('runHitTestCheck', () => {
  it('elementFromPoint가 버튼 자신을 돌려주면 실패로 잡지 않는다', () => {
    document.body.innerHTML = `<button aria-label="확인">확인</button>`
    const btn = document.querySelector('button')!
    vi.spyOn(btn, 'getBoundingClientRect').mockReturnValue(fakeRect(10, 10, 40, 40))
    stubElementFromPoint(btn)

    expect(runHitTestCheck()).toEqual([])
  })

  it('버튼 위를 덮은 오버레이가 잡히면 different-element로 보고한다', () => {
    document.body.innerHTML = `<button aria-label="찜하기">♥</button><div id="overlay"></div>`
    const btn = document.querySelector('button')!
    const overlay = document.querySelector('#overlay') as HTMLElement
    vi.spyOn(btn, 'getBoundingClientRect').mockReturnValue(fakeRect(10, 10, 40, 40))
    stubElementFromPoint(overlay)

    const failures = runHitTestCheck()
    expect(failures).toHaveLength(1)
    expect(failures[0].selector).toContain('찜하기')
    expect(failures[0].reason).toBe('different-element')
  })

  it('elementFromPoint가 아무것도 못 찾으면 no-element-at-point로 보고한다', () => {
    document.body.innerHTML = `<button aria-label="보내기">↑</button>`
    const btn = document.querySelector('button')!
    vi.spyOn(btn, 'getBoundingClientRect').mockReturnValue(fakeRect(10, 10, 40, 40))
    stubElementFromPoint(null)

    const failures = runHitTestCheck()
    expect(failures).toEqual([{ selector: expect.stringContaining('보내기'), reason: 'no-element-at-point' }])
  })

  it('크기가 0×0인 요소(원래 숨겨진 요소)는 건너뛴다', () => {
    document.body.innerHTML = `<button>숨김</button>`
    const btn = document.querySelector('button')!
    vi.spyOn(btn, 'getBoundingClientRect').mockReturnValue(fakeRect(0, 0, 0, 0))
    stubElementFromPoint(null)
    const spy = vi.spyOn(document, 'elementFromPoint')

    expect(runHitTestCheck()).toEqual([])
    expect(spy).not.toHaveBeenCalled()
  })

  // 수정 발주 2단계 검증에서 재현한 버그: 찜 목록처럼 가로로 스크롤하는 줄 안에서 지금 당장
  // 스크롤되어 화면 밖으로 밀려난 버튼(예: "여기로 결정")을 "다른 요소에 가려짐"으로 잘못
  // 잡아 알림이 수십 개 쌓였다. 스크롤 컨테이너 밖으로 밀려난 경우는 실패로 치지 않는다.
  it('가로 스크롤 줄 밖으로 밀려난 버튼은 실패로 잡지 않는다', () => {
    document.body.innerHTML = `<div id="carousel"><button aria-label="여기로 결정">여기로 결정</button></div>`
    const carousel = document.querySelector('#carousel') as HTMLElement
    const btn = document.querySelector('button')!
    vi.spyOn(carousel, 'getBoundingClientRect').mockReturnValue(fakeRect(0, 0, 300, 100))
    Object.defineProperty(carousel, 'scrollWidth', { value: 1200, configurable: true })
    Object.defineProperty(carousel, 'clientWidth', { value: 300, configurable: true })
    vi.spyOn(window, 'getComputedStyle').mockReturnValue({ overflowX: 'auto', overflowY: 'visible' } as CSSStyleDeclaration)
    // 버튼은 캐러셀이 가로로 900px 스크롤된 뒤에나 보이는 자리(화면 좌표로는 캐러셀 박스 밖).
    vi.spyOn(btn, 'getBoundingClientRect').mockReturnValue(fakeRect(950, 10, 80, 40))
    const spy = vi.spyOn(document, 'elementFromPoint')

    expect(runHitTestCheck({ root: carousel })).toEqual([])
    expect(spy).not.toHaveBeenCalled()
  })

  // 수정 발주 3단계 검증에서 재현: 좁은 화면에서 시트가 열리면 카드 뭉치를 max-md:invisible로
  // 잠깐 숨기는데(visibility:hidden), elementFromPoint가 그 버튼을 못 찾는 걸 "가려짐" 실패로
  // 잘못 잡아 시트를 열 때마다 알림이 떴다. 의도적으로 숨은 요소는 검사하지 않는다.
  it('visibility:hidden으로 일부러 숨긴 요소는 실패로 잡지 않는다', () => {
    document.body.innerHTML = `<div id="deck"><button aria-label="찜하기">♥</button></div>`
    const deck = document.querySelector('#deck') as HTMLElement
    const btn = document.querySelector('button')!
    vi.spyOn(deck, 'getBoundingClientRect').mockReturnValue(fakeRect(0, 0, 300, 100))
    vi.spyOn(btn, 'getBoundingClientRect').mockReturnValue(fakeRect(10, 10, 40, 40))
    vi.spyOn(window, 'getComputedStyle').mockImplementation(
      (el) => ({ visibility: el === deck ? 'hidden' : 'visible', display: 'block', opacity: '1', overflowX: 'visible', overflowY: 'visible' }) as CSSStyleDeclaration,
    )
    const spy = vi.spyOn(document, 'elementFromPoint')

    expect(runHitTestCheck()).toEqual([])
    expect(spy).not.toHaveBeenCalled()
  })
})
