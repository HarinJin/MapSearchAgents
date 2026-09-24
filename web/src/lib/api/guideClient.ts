// 실제 가이드 REST + SSE 클라이언트 (docs/frontend-brief/README.md 4-2-1절).
// 비용 확인(POST confirm:false) -> 시작(POST confirm:true) -> 진행 스트림(GET events) -> status 폴링 대체.

import type { GuideClient, GuideStreamHandle } from './guideClientTypes'
import type { GuideEvent, GuidePreviewResponse, GuideStartResponse, GuideStatusResponse } from './types'

async function postGuide<T>(session: string, confirm: boolean): Promise<T> {
  const res = await fetch('/api/guide', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ session, confirm }),
  })
  if (!res.ok) {
    throw new Error(`가이드 요청 실패 (${res.status})`)
  }
  return (await res.json()) as T
}

export const realGuideClient: GuideClient = {
  async previewGuide(session: string): Promise<GuidePreviewResponse> {
    return postGuide<GuidePreviewResponse>(session, false)
  },

  async startGuide(session: string): Promise<GuideStartResponse> {
    return postGuide<GuideStartResponse>(session, true)
  },

  openGuideEvents(eventsUrl, onEvent, onError): GuideStreamHandle {
    const source = new EventSource(eventsUrl)
    source.onmessage = (ev: MessageEvent<string>) => {
      try {
        const parsed = JSON.parse(ev.data) as GuideEvent
        onEvent(parsed)
        if (parsed.type === 'turn.done') source.close()
      } catch (err) {
        onError?.(err instanceof Error ? err : new Error('가이드 이벤트 파싱 실패'))
      }
    }
    source.onerror = () => {
      if (source.readyState === EventSource.CLOSED) {
        onError?.(new Error('가이드 이벤트 연결이 끊겼습니다'))
      }
    }
    return { close: () => source.close() }
  },

  async pollGuideStatus(jobId: string): Promise<GuideStatusResponse> {
    const res = await fetch(`/api/guide/status?jobId=${encodeURIComponent(jobId)}`)
    if (!res.ok) {
      throw new Error(`가이드 상태 조회 실패 (${res.status})`)
    }
    return (await res.json()) as GuideStatusResponse
  },
}
