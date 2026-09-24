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
})
