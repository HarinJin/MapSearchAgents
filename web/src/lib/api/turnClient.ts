// 실제 서버 SSE 클라이언트 (docs/frontend-brief/README.md 4-2절).
// POST /api/turn -> {turnId, session, events} -> EventSource(events).
// turn.done을 받으면 source.close()를 부른다. 429/415/네트워크 오류를 구분해서 던진다.

import type { StartTurnParams, TurnClient, TurnHandle } from './turnClientTypes'
import type { TurnEvent } from './types'

/** POST /api/turn·GET events 실패를 구분하기 위한 오류 종류. */
export type TurnErrorKind = 'rate_limited' | 'unsupported_media' | 'bad_request' | 'network' | 'unknown'

export class TurnRequestError extends Error {
  kind: TurnErrorKind
  status?: number

  constructor(kind: TurnErrorKind, message: string, status?: number) {
    super(message)
    this.name = 'TurnRequestError'
    this.kind = kind
    this.status = status
  }
}

function classifyStatus(status: number): TurnErrorKind {
  if (status === 429) return 'rate_limited'
  if (status === 415) return 'unsupported_media'
  if (status >= 400 && status < 500) return 'bad_request'
  return 'unknown'
}

async function postTurn(params: StartTurnParams): Promise<{ turnId: string; session: string; events: string }> {
  let res: Response
  try {
    res = await fetch('/api/turn', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    })
  } catch (err) {
    throw new TurnRequestError('network', err instanceof Error ? err.message : '네트워크 오류', undefined)
  }

  if (!res.ok) {
    const kind = classifyStatus(res.status)
    let message = `요청 실패 (${res.status})`
    try {
      const body = (await res.json()) as { message?: string }
      if (body?.message) message = body.message
    } catch {
      // 본문이 JSON이 아니어도 상태 코드만으로 계속 진행한다.
    }
    throw new TurnRequestError(kind, message, res.status)
  }

  return (await res.json()) as { turnId: string; session: string; events: string }
}

/** 실제 서버 구현. `client.ts`가 ?mock= 여부로 이 구현과 mockClient를 고른다. */
export const realTurnClient: TurnClient = {
  async startTurn(params, onEvent, onError): Promise<TurnHandle> {
    const { turnId, session, events } = await postTurn(params)

    const source = new EventSource(events)
    source.onmessage = (ev: MessageEvent<string>) => {
      try {
        const parsed = JSON.parse(ev.data) as TurnEvent
        onEvent(turnId, parsed)
        if (parsed.type === 'turn.done') {
          source.close()
        }
      } catch (err) {
        onError?.(new TurnRequestError('unknown', err instanceof Error ? err.message : '이벤트 파싱 실패'))
      }
    }
    source.onerror = () => {
      // EventSource는 재연결을 스스로 시도한다. 완전히 끊긴 신호만 전달한다.
      if (source.readyState === EventSource.CLOSED) {
        onError?.(new TurnRequestError('network', '이벤트 연결이 끊겼습니다'))
      }
    }

    return {
      turnId,
      session,
      close: () => source.close(),
    }
  },

  async cancelTurn(turnId: string): Promise<void> {
    await fetch(`/api/turn/${encodeURIComponent(turnId)}/cancel`, { method: 'POST' })
  },
}
