// guideClient(실제)·mockClient(재생)가 공유하는 가이드 인터페이스.
// README 4-2-1: 비용 미리보기(confirm:false) -> 시작(confirm:true) -> 진행 스트림 -> status 폴링 대체.

import type { GuideEvent, GuidePreviewResponse, GuideStartResponse, GuideStatusResponse } from './types'

export type GuideEventCallback = (event: GuideEvent) => void
export type GuideErrorCallback = (error: Error) => void

export interface GuideStreamHandle {
  close: () => void
}

export interface GuideClient {
  /** confirm:false — 비용 미리보기. API 호출 없음. */
  previewGuide(session: string): Promise<GuidePreviewResponse>
  /** confirm:true — jobId·진행 스트림 주소를 받는다. */
  startGuide(session: string): Promise<GuideStartResponse>
  /** GET {events} (SSE). turn.done을 받으면 스스로 닫는다. */
  openGuideEvents(eventsUrl: string, onEvent: GuideEventCallback, onError?: GuideErrorCallback): GuideStreamHandle
  /** GET /api/guide/status?jobId= — 스트림 대신 폴링만 쓰는 화면용. */
  pollGuideStatus(jobId: string): Promise<GuideStatusResponse>
}
