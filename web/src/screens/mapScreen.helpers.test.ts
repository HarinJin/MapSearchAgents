// 지도 여백 계산 시험 (수정 발주 2단계 "치명" 항목 — 고정값 대신 떠 있는 모듈 실측으로
// padding을 계산해야 카드 뒤로 마커·경로선이 숨지 않는다).

import { describe, expect, it } from 'vitest'

import { computeMapPadding, computeNarrowListMaxHeight } from './mapScreen.helpers'

const VIEWPORT_HEIGHT = 900

describe('computeMapPadding — 넓은 화면', () => {
  it('목록창과 카드 뭉치 중 더 오른쪽까지 뻗은 쪽을 기준으로 왼쪽 여백을 잡는다', () => {
    const padding = computeMapPadding({
      breakpoint: 'wide',
      listCollapsed: false,
      viewportHeight: VIEWPORT_HEIGHT,
      controlsWidth: 44,
      list: { top: 10, right: 350, bottom: 890, left: 10 },
      deck: { top: 400, right: 700, bottom: 780, left: 380 }, // 카드가 목록창보다 더 오른쪽까지 뻗음
      dock: { top: 800, right: 700, bottom: 880, left: 380 },
    })
    // 카드(700)가 목록창(350)보다 오른쪽까지 뻗어 있으므로 그 쪽을 기준으로 잡아야 한다.
    expect(padding.left).toBe(700 + 16)
    expect(padding.bottom).toBe(VIEWPORT_HEIGHT - 800 + 16)
  })

  it('목록창이 접혀 있으면(listCollapsed) 카드 뭉치만 기준으로 삼는다', () => {
    const padding = computeMapPadding({
      breakpoint: 'wide',
      listCollapsed: true,
      viewportHeight: VIEWPORT_HEIGHT,
      controlsWidth: 44,
      list: { top: 10, right: 350, bottom: 60, left: 10 }, // 접혀서 머리줄만 있어도 접힘이면 무시
      deck: { top: 400, right: 700, bottom: 780, left: 380 },
      dock: { top: 800, right: 700, bottom: 880, left: 380 },
    })
    expect(padding.left).toBe(700 + 16)
  })

  it('아직 측정 전(rect가 null)이면 0을 기준으로 잡아 최소한 안 죽는다', () => {
    const padding = computeMapPadding({
      breakpoint: 'wide',
      listCollapsed: false,
      viewportHeight: VIEWPORT_HEIGHT,
      controlsWidth: 44,
      list: null,
      deck: null,
      dock: null,
    })
    expect(padding).toEqual({ top: 72, right: 44 + 24, bottom: 0 + 16, left: 0 + 16 })
  })
})

describe('computeMapPadding — 좁은 화면', () => {
  it('카드·명령창·목록(열려 있으면) 중 가장 위에서 시작하는 것 기준으로 아래 여백을 잡는다', () => {
    const padding = computeMapPadding({
      breakpoint: 'narrow',
      listCollapsed: false,
      viewportHeight: VIEWPORT_HEIGHT,
      controlsWidth: 44,
      list: { top: 500, right: 390, bottom: 900, left: 0 }, // 시트가 열려 카드보다 위에서 시작
      deck: { top: 600, right: 390, bottom: 750, left: 0 },
      dock: { top: 780, right: 390, bottom: 860, left: 0 },
    })
    expect(padding.bottom).toBe(VIEWPORT_HEIGHT - 500 + 12)
    expect(padding.left).toBe(16)
    expect(padding.right).toBe(16)
  })
})

describe('computeNarrowListMaxHeight — 좁은 화면 시트 안 목록 높이', () => {
  it('명령창이 커지면(추천 카드 줄 등) 목록 몫이 그만큼 줄어든다', () => {
    const short = computeNarrowListMaxHeight(844, 200)
    const tall = computeNarrowListMaxHeight(844, 320)
    expect(short).toBe(844 - 72 - 10 - 200)
    expect(tall).toBe(short - 120)
  })

  it('화면 밖까지(음수) 계산되지 않도록 최소값(80)으로 가둔다', () => {
    expect(computeNarrowListMaxHeight(600, 900)).toBe(80)
  })
})
