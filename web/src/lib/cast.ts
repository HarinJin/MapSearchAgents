// 단계 -> 캐릭터 연결 표. web/wireframes/cast.js(발주서 정본, 얼굴 자리 값 그대로)를
// TS로 옮긴다. 백엔드는 stage 이름만 보내고(README 4-2), 캐릭터를 고르는 일은 화면
// 쪽(여기)이 한다(docs/redesign-plan-2026-09-24.md 11-2-3절 — 실제로 판단하는 AI
// 에이전트 4명에만 캐릭터를 둔다).

import type { StageName } from './api/types'

export interface FaceGeometry {
  /** 캐릭터 칸(%) 기준 눈 중심·반지름. wireframes/eye-rig.js가 쓰는 값과 같다. */
  cx: number
  cy: number
  rx: number
  ry: number
}

export type CastId = 'interpreter' | 'inspector' | 'advisor' | 'recorder'

/** 캐릭터마다 다른 강조색 — 실제 색값(토큰)은 fe-tokens의 tokens.ts가 정의한다. */
export type CastAccent = 'sky' | 'sunflower' | 'coral' | 'mint'

export interface CastMember {
  id: CastId
  name: string
  object: string
  /** 이 캐릭터가 붙는 시스템 단계. AI 4단계(understand·verify·recommend·guide.write)만 있다. */
  stage: Extract<StageName, 'understand' | 'verify' | 'recommend' | 'guide.write'>
  job: string
  /** 얼굴 없는 머리 PNG. assets-src에서 복사된 web/public/agents/<id>.png. */
  body: string
  face: FaceGeometry
  accent: CastAccent
}

export const CAST: CastMember[] = [
  {
    id: 'interpreter',
    name: '통역사',
    object: '사전',
    stage: 'understand',
    job: '질문을 알아듣고 검색 계획으로 옮겨요',
    body: '/agents/interpreter.png',
    face: { cx: 53, cy: 55, rx: 12, ry: 9 },
    accent: 'sky',
  },
  {
    id: 'inspector',
    name: '검수원',
    object: '돋보기',
    stage: 'verify',
    job: '영업 여부·조건·리뷰 근거를 확인해요',
    body: '/agents/inspector.png',
    face: { cx: 50, cy: 50, rx: 6, ry: 7 },
    accent: 'sunflower',
  },
  {
    id: 'advisor',
    name: '조언가',
    object: '말풍선',
    stage: 'recommend',
    job: '놓치기 쉬운 질문을 챙겨요',
    body: '/agents/advisor.png',
    face: { cx: 50, cy: 53, rx: 12, ry: 8 },
    accent: 'coral',
  },
  {
    id: 'recorder',
    name: '기록원',
    object: '수첩',
    stage: 'guide.write',
    job: '리뷰를 모아 가이드를 적어요',
    body: '/agents/recorder.png',
    face: { cx: 46, cy: 56, rx: 8, ry: 11 },
    accent: 'mint',
  },
]

export const STAGE_CAST: Partial<Record<StageName, CastId>> = Object.fromEntries(
  CAST.map((c) => [c.stage, c.id]),
) as Partial<Record<StageName, CastId>>

export function castById(id: CastId): CastMember | undefined {
  return CAST.find((c) => c.id === id)
}

/** 단계 이름으로 캐릭터를 찾는다. 코드 단계(echo·search·route·guide.collect·reviews)는 없다. */
export function castForStage(stage: StageName): CastMember | undefined {
  const id = STAGE_CAST[stage]
  return id ? castById(id) : undefined
}

/**
 * 서버가 message를 안 보냈을 때 쓰는 기본 진행 문구(README 5절 "진행 문구 예").
 * echo는 이벤트 이름이지 stage.status의 stage 값은 아니지만, 무대 문구 표에서는
 * 같은 자리를 쓰므로 여기 함께 둔다.
 */
export const STAGE_DEFAULT_MESSAGE: Record<StageName | 'echo', string> = {
  echo: '들은 것을 지도에 먼저 펼쳐요',
  understand: '무엇을 찾는지 살펴보는 중',
  search: '조건에 맞는 장소를 찾는 중',
  route: '길을 그리는 중',
  verify: '영업 여부와 조건을 확인하는 중',
  recommend: '놓친 조건이 없는지 보는 중',
  'guide.collect': '리뷰를 모으는 중',
  'guide.write': '가이드를 적는 중',
  'guide.page': '가이드 페이지를 만드는 중',
  reviews: '리뷰에서 근거를 찾는 중',
}

/** 캐릭터가 없는 코드 단계 — AgentBubble 문구만 뜨고 AgentCharacter는 뜨지 않는다. */
export const CODE_ONLY_STAGES: readonly StageName[] = ['search', 'route', 'guide.collect', 'guide.page', 'reviews']

export function isCodeOnlyStage(stage: StageName): boolean {
  return CODE_ONLY_STAGES.includes(stage)
}
