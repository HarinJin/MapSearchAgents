// 지도 여백 계산 시험 (수정 발주 2단계 "치명" 항목 — 고정값 대신 떠 있는 모듈 실측으로
// padding을 계산해야 카드 뒤로 마커·경로선이 숨지 않는다).

import { describe, expect, it } from 'vitest'

import { computeMapPadding, computeNarrowListMaxHeight } from './mapScreen.helpers'

const VIEWPORT_HEIGHT = 900
const VIEWPORT_WIDTH = 1440

describe('computeMapPadding — 넓은 화면', () => {
  it('카드가 목록창 바로 옆이면(사이 틈이 좁으면) 카드 오른쪽 띠를 기준으로 왼쪽 여백을 잡는다', () => {
    const padding = computeMapPadding({
      breakpoint: 'wide',
      listCollapsed: false,
      viewportHeight: VIEWPORT_HEIGHT,
      viewportWidth: VIEWPORT_WIDTH,
      controlsWidth: 44,
      list: { top: 10, right: 350, bottom: 890, left: 10 },
      deck: { top: 400, right: 700, bottom: 780, left: 380 }, // 목록창(350)~카드(380) 틈이 30px뿐
      dock: { top: 800, right: 700, bottom: 880, left: 380 },
    })
    // 틈(30)보다 카드 오른쪽 띠(1440-700-44=696)가 훨씬 넓으므로 그 쪽을 기준으로 잡는다.
    expect(padding.left).toBe(700 + 16)
    expect(padding.bottom).toBe(VIEWPORT_HEIGHT - 800 + 16)
  })

  it('목록창과 카드 사이 빈 틈이 카드 오른쪽 띠보다 넓으면 그 틈을 쓴다(실제 겪은 버그 재현)', () => {
    // 검증 지적(2026-09-25) — 실제 서버로 "합정역 근처 조용한 북카페"(반경 2km)를 재생하니
    // 카드가 화면 가운데쯤(목록창에서 385px 떨어져) 떠 있는데, 예전 방식은 "카드 오른쪽까지
    // 전부 제외"만 써서 카드~화면 끝의 좁은 띠(약 235px)에 4km를 욱여넣어 지도가 서울 전역이
    // 보일 만큼 지나치게 줌아웃됐다. 이 틈(385px)이 오른쪽 띠(235px)보다 넓으므로 틈을 써야 한다.
    const padding = computeMapPadding({
      breakpoint: 'wide',
      listCollapsed: false,
      viewportHeight: VIEWPORT_HEIGHT,
      viewportWidth: VIEWPORT_WIDTH,
      controlsWidth: 150,
      list: { top: 10, right: 350, bottom: 890, left: 10 },
      deck: { top: 228, right: 1055, bottom: 534, left: 735 }, // 목록창(350)~카드(735) 틈 385px
      dock: { top: 617, right: 1175, bottom: 890, left: 615 },
    })
    // 틈(385) > 오른쪽 띠(1440-1055-150=235) → 틈을 쓴다: 왼쪽은 목록창만, 오른쪽은 카드
    // 왼쪽 끝(735)부터 화면 끝까지 전부 제외.
    expect(padding.left).toBe(350 + 16)
    expect(padding.right).toBe(1440 - 735 + 16)
  })

  it('목록창이 접혀 있으면(listCollapsed) 목록창 폭을 0으로 친다', () => {
    const padding = computeMapPadding({
      breakpoint: 'wide',
      listCollapsed: true,
      viewportHeight: VIEWPORT_HEIGHT,
      viewportWidth: VIEWPORT_WIDTH,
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
      viewportWidth: VIEWPORT_WIDTH,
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
      viewportWidth: 390,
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
