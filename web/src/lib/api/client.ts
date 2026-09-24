// 실제/목 클라이언트를 한 곳에서 고른다. 주소에 ?mock=<흐름>이 있으면 목, 없으면 실제
// (docs/frontend-build-spec.md 6-4절). ?speed=<n>은 목 재생 배속.

import { createMockGuideClient, createMockTurnClient } from './mockClient'
import { realGuideClient } from './guideClient'
import { realTurnClient } from './turnClient'

import type { GuideClient } from './guideClientTypes'
import type { TurnClient } from './turnClientTypes'

function readQueryParams(): URLSearchParams {
  if (typeof window === 'undefined') return new URLSearchParams()
  return new URLSearchParams(window.location.search)
}

/** ?mock= 값이 있으면 그 흐름 이름을, 없으면 null을 돌려준다. */
export function getMockFlowFromUrl(): string | null {
  return readQueryParams().get('mock')
}

/** ?speed= 값(양수). 없거나 잘못되면 1. */
export function getMockSpeedFromUrl(): number {
  const raw = readQueryParams().get('speed')
  const parsed = raw ? Number(raw) : NaN
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1
}

let turnClientSingleton: TurnClient | null = null
let guideClientSingleton: GuideClient | null = null
let cachedFlowKey: string | null | undefined

/** MapScreen·turnStore가 부르는 단일 진입점. ?mock=이 바뀌면(주소 이동) 새로 고른다. */
export function getTurnClient(): TurnClient {
  const flowKey = getMockFlowFromUrl()
  if (turnClientSingleton && cachedFlowKey === flowKey) return turnClientSingleton
  cachedFlowKey = flowKey
  turnClientSingleton = flowKey ? createMockTurnClient(flowKey, getMockSpeedFromUrl()) : realTurnClient
  return turnClientSingleton
}

export function getGuideClient(): GuideClient {
  const flowKey = getMockFlowFromUrl()
  if (guideClientSingleton && cachedFlowKey === flowKey) return guideClientSingleton
  guideClientSingleton = flowKey ? createMockGuideClient(getMockSpeedFromUrl()) : realGuideClient
  return guideClientSingleton
}

/** 테스트에서 싱글턴을 초기화할 때 쓴다. */
export function resetClientCache(): void {
  turnClientSingleton = null
  guideClientSingleton = null
  cachedFlowKey = undefined
}
