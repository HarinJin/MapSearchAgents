// 질문 기록 한 건의 모양(계획서 2-6절 "메신저 대화방" 비유 — 접힌 기록 한 줄 + 펼치면
// 그때의 이해·장소·답변·추천·찜·결정·가이드·리뷰 근거가 그대로 열린다).

import type { Answer, Recommendation, SearchResponse, UnderstoodData } from '../api/types'
import type { SortKey } from '../store/resultsStore'

export type HistoryTurnKind = 'search' | 'refine' | 'clarify'

export interface HistoryEntry {
  /** 그 턴의 turnId — 기본 키. */
  id: string
  message: string
  timestamp: number
  favorite: boolean
  kind: HistoryTurnKind

  understood: UnderstoodData | null
  response: SearchResponse | null
  answer: Answer | null
  recommendations: Recommendation[]

  liked: string[]
  passed: string[]
  chosen: string | null
  sort: SortKey

  /** 가이드(유료)를 만들었으면 함께 보관해서 같은 내용에 돈을 다시 쓰지 않게 한다. */
  guideUrl: string | null
  /** 열어 본 적 있는 장소별 리뷰 근거(유료)의 placeId 목록. */
  reviewedPlaceIds: string[]
}
