// turnClient(실제 SSE)·mockClient(fixtures 재생)가 공유하는 인터페이스.
// MapScreen·turnStore는 이 인터페이스만 보고 실제/목을 구분하지 않는다.

import type { TurnEvent } from './types'

export interface StartTurnParams {
  message: string
  session?: string
  clientLocation?: { lat: number; lng: number }
  /** 되묻기 카드에서 답할 때, 그 되묻기 턴의 turnId. */
  replyTo?: string
  /** 되묻기 카드에서 고른 선택지의 type. */
  clarifyOption?: 'geolocation' | 'input'
}

export interface TurnHandle {
  turnId: string
  session: string
  /** turn.done 전에 화면이 스스로 스트림을 끊을 때(정지 버튼 등) 부른다. */
  close: () => void
}

/**
 * 이벤트 콜백은 (turnId, event) 쌍으로 받는다. turnId는 그 커넥션이 속한 턴을
 * 클라이언트(실제·목 모두)가 스스로 알고 있는 값이라, 구독 쪽이 별도 클로저로
 * turnId를 기억하지 않아도 "이전 turnId 이벤트 버리기"를 store 쪽에서 할 수 있다.
 */
export type TurnEventCallback = (turnId: string, event: TurnEvent) => void
export type TurnErrorCallback = (error: Error) => void

export interface TurnClient {
  startTurn(params: StartTurnParams, onEvent: TurnEventCallback, onError?: TurnErrorCallback): Promise<TurnHandle>
  cancelTurn(turnId: string): Promise<void>
}
