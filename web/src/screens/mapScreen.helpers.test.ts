// 지도 여백 계산 시험 (수정 발주 2단계 "치명" 항목 — 고정값 대신 떠 있는 모듈 실측으로
// padding을 계산해야 모듈 뒤로 마커·경로선이 숨지 않는다). 2026-09-27: 목록창이 오른쪽으로
// 옮겨 가고 카드 뭉치는 마커를 눌렀을 때만 뜨게 바뀌어 다시 썼다.

import { describe, expect, it } from 'vitest'

import { computeFreeSpotBesideDeck, computeMapPadding, computeNarrowListMaxHeight, isPointInRect } from './mapScreen.helpers'

const VIEWPORT_HEIGHT = 900
const VIEWPORT_WIDTH = 1440

describe('computeMapPadding — 넓은 화면(목록창 오른쪽)', () => {
  it('오른쪽 목록창과 그 왼쪽 조작 열만큼 오른쪽 여백을, 명령창만큼 아래 여백을 잡는다', () => {
    const padding = computeMapPadding({
      breakpoint: 'wide',
      viewportHeight: VIEWPORT_HEIGHT,
      viewportWidth: VIEWPORT_WIDTH,
      controlsWidth: 44,
      list: { top: 10, right: 1430, bottom: 890, left: 1090 },
      dock: { top: 800, right: 820, bottom: 880, left: 260 },
    })
    expect(padding.right).toBe(1440 - 1090 + 44 + 24)
    expect(padding.left).toBe(16)
    expect(padding.bottom).toBe(VIEWPORT_HEIGHT - 800 + 16)
  })

  it('카드 뭉치는 여백에 넣지 않는다 — 카드를 열고 닫을 때 지도가 옮겨 가지 않게(하린 지시 2026-09-27)', () => {
    const input = {
      breakpoint: 'wide' as const,
      viewportHeight: VIEWPORT_HEIGHT,
      viewportWidth: VIEWPORT_WIDTH,
      controlsWidth: 44,
      list: { top: 10, right: 1430, bottom: 890, left: 1090 },
      dock: { top: 800, right: 820, bottom: 880, left: 260 },
    }
    expect(computeMapPadding({ ...input, deck: { top: 300, right: 700, bottom: 700, left: 380 } } as never)).toEqual(computeMapPadding(input))
  })

  it('아직 측정 전(rect가 null)이면 조작 열만 피해 최소한 안 죽는다', () => {
    const padding = computeMapPadding({
      breakpoint: 'wide',
      viewportHeight: VIEWPORT_HEIGHT,
      viewportWidth: VIEWPORT_WIDTH,
      controlsWidth: 44,
      list: null,
      dock: null,
    })
    expect(padding).toEqual({ top: 72, right: 44 + 24, bottom: 16, left: 16 })
  })
})

describe('computeMapPadding — 좁은 화면', () => {
  it('명령창·목록(열려 있으면) 중 더 위에서 시작하는 것 기준으로 아래 여백을 잡는다', () => {
    const padding = computeMapPadding({
      breakpoint: 'narrow',
      viewportHeight: VIEWPORT_HEIGHT,
      viewportWidth: 390,
      controlsWidth: 44,
      list: { top: 500, right: 390, bottom: 900, left: 0 },
      dock: { top: 780, right: 390, bottom: 860, left: 0 },
    })
    expect(padding.bottom).toBe(VIEWPORT_HEIGHT - 500 + 12)
    expect(padding.left).toBe(16)
    expect(padding.right).toBe(16)
  })
})

describe('computeFreeSpotBesideDeck — 카드가 떠 있을 때 마커를 둘 빈자리', () => {
  const viewport = { top: 0, left: 0, right: 1440, bottom: 900 }
  const padding = { top: 72, right: 408, bottom: 116, left: 16 }
  it('카드 왼쪽 띠가 더 넓으면 그 가운데', () => {
    const spot = computeFreeSpotBesideDeck(viewport, padding, { top: 200, bottom: 700, left: 600, right: 920 }, false)
    expect(spot.x).toBe((16 + 600) / 2)
  })
  it('카드 오른쪽 띠(목록창·조작 열 왼쪽까지)가 더 넓으면 그 가운데', () => {
    const spot = computeFreeSpotBesideDeck(viewport, padding, { top: 200, bottom: 700, left: 200, right: 520 }, false)
    expect(spot.x).toBe((520 + 1032) / 2)
  })
  it('좁은 화면은 카드 위 띠 가운데', () => {
    const spot = computeFreeSpotBesideDeck({ top: 0, left: 0, right: 390, bottom: 844 }, { top: 72, right: 16, bottom: 200, left: 16 }, { top: 300, bottom: 640, left: 50, right: 340 }, true)
    expect(spot).toEqual({ x: 195, y: (72 + 288) / 2 })
  })
})

describe('isPointInRect', () => {
  it('여유(margin)만큼 바깥도 안으로 친다', () => {
    expect(isPointInRect({ x: 95, y: 50 }, { top: 0, left: 100, right: 200, bottom: 100 }, 8)).toBe(true)
    expect(isPointInRect({ x: 80, y: 50 }, { top: 0, left: 100, right: 200, bottom: 100 }, 8)).toBe(false)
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
