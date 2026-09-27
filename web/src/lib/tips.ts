// 기다리는 동안 보여줄 질문 방식 팁 + 첫 화면 예시 질문.
// 원본: .claude/skills/map-search/references/recommend-playbook.md 1절
// "7가지 렌즈 — 지도앱 필터 습관을 넘는 질문 방식" 표. 문구는 그 표의 발동 단서·제안
// 문장 예에서 그대로 가져왔다(지어내지 않음). docs/frontend-brief/README.md 6절 4번.

export type QuestionLens =
  | 'situation'
  | 'route'
  | 'real-distance'
  | 'time'
  | 'hidden-condition'
  | 'next-stop'
  | 'evidence'

export interface WaitingTip {
  lens: QuestionLens
  /** 렌즈 한글 이름(recommend-playbook.md 1절 표). */
  lensName: string
  text: string
}

/** 질문 방식 팁 문구(6절 4번). 2026-09-27 AgentTipCard를 화면에서 뺀 뒤로는 화면에서 쓰지 않는다 — 문구 원본으로만 둔다. */
export const WAITING_TIPS: WaitingTip[] = [
  {
    lens: 'situation',
    lensName: '상황',
    text: '"카페"만 말하지 않고 누구와 뭘 하러 가는지 말하면(예: "판교에서 5살 아이랑 부부가 쉬기 좋은 카페") 그 상황에 맞춰 찾아요.',
  },
  {
    lens: 'route',
    lensName: '경로',
    text: '"가는 길에"라고 말하면 도착지 근처만이 아니라 출발지→도착지 경로 위에서 찾아요(예: "강남에서 판교 가는 길에 들를 점심").',
  },
  {
    lens: 'real-distance',
    lensName: '실제 이동',
    text: '"걸어서 10분"처럼 말하면 반경 원(직선거리)이 아니라 실제 이동거리로 찾아요(예: "광교중앙역에서 걸어서 10분 안 카페").',
  },
  {
    lens: 'time',
    lensName: '시간',
    text: '"지금"이나 시각을 말하면 그때 열려 있는 곳만 찾아요(예: "지금 문 연 신주쿠 라멘집").',
  },
  {
    lens: 'hidden-condition',
    lensName: '숨은 조건',
    text: '"아이랑"처럼 동행을 말하면 노키즈존 같이 놓치기 쉬운 조건도 확인 가능/불가로 표시해서 보여줘요(예: "광교에서 아이랑 갈 카페, 노키즈존 아닌 곳").',
  },
  {
    lens: 'next-stop',
    lensName: '다음 동선',
    text: '장소를 찾은 다음엔 "그다음 갈 곳"도 같은 동네에서 이어서 찾을 수 있어요(예: "광교에서 아이랑 뛰어놀 수 있는 공원").',
  },
  {
    lens: 'evidence',
    lensName: '리뷰 근거',
    text: '"리뷰에 후기 있는 곳만"이라고 말하면 리뷰에서 조건의 근거를 찾아줘요(유료, 예: "리뷰에 아이 동반 후기 있는 카페만").',
  },
]

export interface StarterQuestion {
  lens: QuestionLens
  text: string
  /** 국내(카카오, 무료) / 해외(구글, 유료) 여부 — 첫 화면 카드가 배지로 구분할 수 있게. */
  region: 'domestic' | 'overseas'
}

/**
 * 첫 화면 SearchStarterChips. 7가지 질문 방식을 하나씩 보여준다. 예시에는 위치를
 * 반드시 넣는다(README 3-2 — 위치 없는 예시는 이제 되묻기로 끝난다). 국내 위주 +
 * 해외 1개(신주쿠 라멘집).
 */
export const STARTER_QUESTIONS: StarterQuestion[] = [
  { lens: 'situation', text: '판교에서 5살 아이랑 부부가 쉬기 좋은 카페', region: 'domestic' },
  { lens: 'route', text: '강남에서 판교 가는 길에 들를 점심', region: 'domestic' },
  { lens: 'real-distance', text: '광교중앙역에서 걸어서 10분 안 카페', region: 'domestic' },
  { lens: 'time', text: '지금 문 연 신주쿠 라멘집', region: 'overseas' },
  { lens: 'hidden-condition', text: '광교에서 아이랑 갈 카페, 노키즈존 아닌 곳', region: 'domestic' },
  { lens: 'next-stop', text: '광교에서 아이랑 뛰어놀 수 있는 공원', region: 'domestic' },
  { lens: 'evidence', text: '리뷰에 아이 동반 후기 있는 카페만', region: 'domestic' },
]
