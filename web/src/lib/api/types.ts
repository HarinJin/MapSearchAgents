// 백엔드 계약의 정본 타입. 정본 순서: docs/pipeline-schema.md 2절 > docs/frontend-brief/README.md 4절 >
// scripts/types/place.js > fixtures(docs/frontend-brief/fixtures/*.json) 실측값.
// fixtures에만 있고 문서에 없는 필드도 옵셔널로 전부 반영한다(발주서 6절 "빠짐없이").

// ---------------------------------------------------------------------------
// 공통
// ---------------------------------------------------------------------------

/** 이벤트 봉투 공통 모양. t는 턴 시작부터 흐른 시간(ms). */
export interface EventEnvelope<Type extends string, Data> {
  seq: number
  t: number
  type: Type
  data: Data
}

// ---------------------------------------------------------------------------
// Place (scripts/types/place.js normalizeKakaoPlace/normalizeGooglePlace)
// ---------------------------------------------------------------------------

export type Provider = 'kakao' | 'google'

export interface PlaceLocation {
  latitude: number | null
  longitude: number | null
}

/** priceLevel은 구글이 문자열 enum으로 준다(예: "PRICE_LEVEL_MODERATE"). */
export type PriceLevel =
  | 'PRICE_LEVEL_FREE'
  | 'PRICE_LEVEL_INEXPENSIVE'
  | 'PRICE_LEVEL_MODERATE'
  | 'PRICE_LEVEL_EXPENSIVE'
  | 'PRICE_LEVEL_VERY_EXPENSIVE'
  | string

export type RouteSegment = 'start' | 'middle' | 'end' | string

export interface Place {
  id: string
  provider?: Provider
  displayName: string
  formattedAddress: string
  roadAddress: string | null
  location: PlaceLocation
  lat: number | null
  lng: number | null
  category?: string
  categoryCode: string
  categoryName: string
  categoryGroupName: string
  categoryPath: string[]
  detailCategory: string
  phone: string
  /** 필수 — 항상 표시(발주서 8절 4번). */
  placeUrl: string
  /** 검색 중심점으로부터의 직선거리(m). radius/route에서 채워짐. */
  distance: number | null

  // Layer 2: Google 보강 (enrich 트리거 시에만 채워짐)
  openNow: boolean | null
  closingTime: string | null
  timeUntilClose: number | null
  closingWarning: string | null
  rating: number | null
  reviewCount: number | null
  /** 백엔드 대리 주소 `/api/photo?ref=...&w=...`. 구글 키는 브라우저로 가지 않는다. */
  photoUrl: string | null
  priceLevel: PriceLevel | null
  /** 가이드 보강에서만 오는 구글 한줄 소개. */
  editorialSummary?: string | null

  // 실거리(point_travel)
  travelDistance: number | null
  travelDuration: number | null
  travelMode: 'driving' | 'walking' | null

  // Layer 3: 에이전트 해석 컨텍스트
  tags: string[]
  suitability: string[]
  priceHint: string | null
  timeMatch: string | null
  /** route 전략에서 경로상 위치. */
  routeSegment: RouteSegment | null
  /** route 전략에서 출발지로부터의 누적 거리(m). */
  distanceFromStart: number | null
  areaGroup: string | null
  dayGroup: number | null
  tripRole: string | null
  disclaimer: string | null
}

/** app.js attachRouteDeviation()이 클라이언트에서만 붙이는 필드. 서버는 모른다. */
export interface PlaceWithDeviation extends Place {
  _deviationM?: number
}

// ---------------------------------------------------------------------------
// SearchPlan (docs/pipeline-schema.md 1절, Translator 출력 = run-search.js 입력)
// ---------------------------------------------------------------------------

export type SearchStrategy = 'radius' | 'route' | 'point_travel'

export interface PlanEndpoint {
  name?: string
  lat?: number
  lng?: number
}

export interface TimeConditionInput {
  originalText: string
}

export interface SearchPlan {
  query: string
  provider?: Provider
  strategy?: SearchStrategy
  origin: PlanEndpoint
  destination?: PlanEndpoint
  keywords?: string[]
  categoryCode?: string | null
  radius?: number
  distanceThreshold?: number
  travelMode?: 'walking' | 'driving' | null
  timeCondition?: string | TimeConditionInput | null
  maxResults?: number
  enrich?: boolean | null
  noCache?: boolean
  language?: string
  region?: string
}

// ---------------------------------------------------------------------------
// TimeCondition (scripts/types/enrichment.js parseTimeCondition() 반환값)
// ---------------------------------------------------------------------------

export interface TimeCondition {
  type: 'now' | 'specific_time' | 'day_part' | 'none'
  originalText: string
  hour?: number
  minute?: number
  dayPart?: 'morning' | 'lunch' | 'afternoon' | 'dinner' | 'night' | 'latenight'
  startHour?: number
  endHour?: number
  userGuidance: string
}

// ---------------------------------------------------------------------------
// SearchResponse = AgentResponse (docs/pipeline-schema.md 2절)
// ---------------------------------------------------------------------------

export interface SearchParamsLocation {
  name: string | null
  lat: number
  lng: number
}

export interface SearchParams {
  location: SearchParamsLocation
  destination: SearchParamsLocation | null
  radius: number
  keywords: string[]
  categoryCode: string | null
  sort: 'accuracy' | string
}

export interface RoutePoint {
  lat: number
  lng: number
}

export interface RouteData {
  origin: { lat: number; lng: number; name: string | null }
  destination: { lat: number; lng: number; name: string | null }
  /** encoded polyline. 화면은 이 문자열이 아니라 decodedPoints를 그린다. */
  polyline: string
  /** 8절 5번 — 백엔드가 준 좌표 그대로 그린다. 직접 보간 금지. */
  decodedPoints: RoutePoint[]
}

export interface ValidationFix {
  field: string
  fix: string
}
export interface ValidationIssue {
  field: string
  message: string
}
/** places.response.meta.validation — 백엔드가 응답 전에 검증한 결과(7절 자가 점검과 짝). */
export interface ValidationResult {
  valid: boolean
  fixes: ValidationFix[]
  errors: ValidationIssue[]
  /** 최대 20개. */
  warnings: ValidationIssue[]
  warningCount: number
}

export interface ResponseMetaError {
  step: string
  error: string
}

export interface ResponseMeta {
  apiCalls: number
  cacheHits: number
  strategyUsed: SearchStrategy | string
  duplicatesRemoved: number
  enrichmentStatus: 'none' | 'complete'
  errors?: ResponseMetaError[]
  validation?: ValidationResult
  /**
   * 거리 제한 검색("걸어서 5분")에서 국내(카카오)는 실제 길찾기가 없어 직선거리로 거른다
   * (README 4-2절). 이때만 "straight-line"이 오고, distance 필드에 직선거리가 담긴다.
   * 2026-09-24 이전 fixtures에는 아직 이 필드가 없어 옵셔널로 둔다.
   */
  distanceMethod?: 'straight-line' | null
}

export type QueryType = 'simple' | 'contextual' | 'route' | 'complex'
export type DistanceMode = 'route' | 'point_travel' | null

export interface SearchResponse {
  query: string
  processedQuery: string
  queryType: QueryType
  scenarios: string[]
  confidence: number

  provider: Provider
  distanceMode: DistanceMode
  distanceThreshold: number | null
  travelMode: 'driving' | 'walking' | null

  searchParams: SearchParams
  places: Place[]
  totalCount: number

  summary: string
  contextNote: string | null
  limitations: string[]
  followUpQuestions: string[]

  timeCondition: TimeCondition | null

  meta: ResponseMeta

  /** strategy가 route일 때만 존재. */
  route?: RouteData
}

// ---------------------------------------------------------------------------
// echo
// ---------------------------------------------------------------------------

export type EchoChipKind = 'place' | 'route' | 'distance' | 'time' | 'companion' | 'category' | 'condition'

export interface EchoChip {
  kind: EchoChipKind
  text: string
}

export type AnchorSource = 'station' | 'region' | 'device'

export interface Anchor {
  lat: number
  lng: number
  name?: string
  source?: AnchorSource
}

export interface EchoData {
  chips: EchoChip[]
  /** 처음엔 null, 좌표를 찾으면 같은 칩 모양으로 한 번 더 온다(4-2). */
  anchor: Anchor | null
}

// ---------------------------------------------------------------------------
// stage.status
// ---------------------------------------------------------------------------

/** 시스템 단계 이름. 캐릭터 연결은 lib/cast.ts가 정한다(백엔드는 이 이름만 안다). */
export type StageName =
  | 'understand'
  | 'search'
  | 'route'
  | 'verify'
  | 'recommend'
  | 'guide.collect'
  | 'guide.write'
  | 'guide.page'
  | 'reviews'

export type StageStatusValue = 'working' | 'done' | 'failed' | 'skipped'

export interface StageProgress {
  done: number
  total: number
}

export interface StageStatusData {
  stage: StageName
  status: StageStatusValue
  message?: string
  progress?: StageProgress
}

// ---------------------------------------------------------------------------
// understood
// ---------------------------------------------------------------------------

export type ConditionMissing = 'origin' | 'destination' | 'target'

export interface ClarifyOption {
  type: 'geolocation' | 'input'
  label: string
}

export interface ClarifyData {
  question: string
  reason?: string
  missing?: ConditionMissing[]
  options: ClarifyOption[]
}

/** understood.conditions[] 항목 — 판단 칸이 뽑으면 source:"decision"이 붙는다(4-2). */
export interface PlanCondition {
  id?: string
  kind?: string
  label: string
  searchable?: boolean
  threshold?: number
  reason?: string
  source?: 'decision'
}

export type UnderstoodData =
  | { action: 'search'; plan: SearchPlan; conditions: PlanCondition[]; interpretation?: string }
  | { action: 'refine'; filter: Record<string, unknown>; conditions: PlanCondition[] }
  | { action: 'clarify'; clarify: ClarifyData; conditions: PlanCondition[] }

// ---------------------------------------------------------------------------
// recommendations
// ---------------------------------------------------------------------------

export type RecommendationLens =
  | 'situation'
  | 'route'
  | 'real-distance'
  | 'time'
  | 'hidden-condition'
  | 'next-stop'
  | 'evidence'

export type RecommendationFeasibility = 'searchable' | 'partial' | 'verify-onsite'
export type RecommendationCost = 'free' | 'paid'

export interface Recommendation {
  lens: RecommendationLens | string
  /** 칩을 누르면 그대로 전송되는 사용자 말투 문장. */
  query: string
  why: string
  trigger?: string
  feasibility: RecommendationFeasibility
  cost: RecommendationCost
}

export interface RecommendationsData {
  situation: string
  recommendations: Recommendation[]
  skipReason: string | null
}

// ---------------------------------------------------------------------------
// places
// ---------------------------------------------------------------------------

export interface PlacesData {
  response: SearchResponse
}

// ---------------------------------------------------------------------------
// answer
// ---------------------------------------------------------------------------

export type ConditionStatus = 'met' | 'partial' | 'unknown' | 'unmet'

export interface AnswerConditionResult {
  id?: string
  label: string
  status: ConditionStatus
  note?: string
}

export interface PlaceNote {
  placeId: string
  note: string
}

export type EvidenceStatus = 'met' | 'likely' | 'unknown' | 'unmet'
export type EvidenceSource = 'api' | 'review' | 'inference'

export interface EvidenceItem {
  conditionId: string
  kind?: string
  status: EvidenceStatus
  evidence: string
  source: EvidenceSource
}

export interface PlaceEvidenceEntry {
  placeId: string
  items: EvidenceItem[]
}

export interface Answer {
  summary: string
  conditions: AnswerConditionResult[]
  placeNotes: PlaceNote[]
  placeEvidence: PlaceEvidenceEntry[]
  limitations: string[]
  /** 사용자 말투의 실행 가능한 문장 0~3개(빈 배열일 수 있음). */
  suggestions: string[]
  mode?: 'llm' | 'template' | string
}

// ---------------------------------------------------------------------------
// budget
// ---------------------------------------------------------------------------

export interface Budget {
  date: string
  textSearchCalls: number
  textSearchCap: number
  detailsCalls: number
  detailsCap: number
  photoCalls?: number
  photoCap?: number
}

// ---------------------------------------------------------------------------
// error / turn.done
// ---------------------------------------------------------------------------

export interface ErrorData {
  stage: StageName
  message: string
  recoverable: boolean
  fallback?: 'template' | 'regex'
}

export interface TurnDoneData {
  durationMs: number
  awaiting?: 'clarify'
  cancelled?: boolean
  reason?: 'superseded' | 'user'
  settled?: boolean
}

export interface TurnAcceptedData {
  turnId: string
  message: string
}

// ---------------------------------------------------------------------------
// 턴 스트림 이벤트 판별 합집합
// ---------------------------------------------------------------------------

export type TurnEvent =
  | EventEnvelope<'turn.accepted', TurnAcceptedData>
  | EventEnvelope<'echo', EchoData>
  | EventEnvelope<'stage.status', StageStatusData>
  | EventEnvelope<'understood', UnderstoodData>
  | EventEnvelope<'recommendations', RecommendationsData>
  | EventEnvelope<'places', PlacesData>
  | EventEnvelope<'answer', Answer>
  | EventEnvelope<'budget', Budget>
  | EventEnvelope<'error', ErrorData>
  | EventEnvelope<'turn.done', TurnDoneData>

export type TurnEventType = TurnEvent['type']

// ---------------------------------------------------------------------------
// 가이드 (.claude/skills/map-search/references/guide-schema.md)
// ---------------------------------------------------------------------------

export interface GuideEvidence {
  placeId: string
  placeName: string
  text: string
  translatedText: string
  author: string
  rating: number
}

export interface GuideWarning {
  placeId: string
  placeName: string
  text: string
}

export interface GuideSection {
  id: string
  icon: string
  title: string
  description: string
  reason: string
  placeIds: string[]
  evidence: GuideEvidence[]
}

export interface GuideSchema {
  sections: GuideSection[]
  tips: string[]
  warnings: GuideWarning[]
}

export interface GuideAcceptedData {
  jobId: string
  placesCount: number
  estimatedSeconds: number
}

export interface EnrichedData {
  places: Place[]
}

export interface GuideDoneData {
  durationMs: number
  url?: string
  degraded?: boolean
}

export type GuideEvent =
  | EventEnvelope<'guide.accepted', GuideAcceptedData>
  | EventEnvelope<'stage.status', StageStatusData>
  | EventEnvelope<'enriched', EnrichedData>
  | EventEnvelope<'budget', Budget>
  | EventEnvelope<'guide', GuideSchema>
  | EventEnvelope<'error', ErrorData>
  | EventEnvelope<'turn.done', GuideDoneData>

export type GuideEventType = GuideEvent['type']

// ---------------------------------------------------------------------------
// 가이드 REST 계약 (README 4-2-1)
// ---------------------------------------------------------------------------

export interface GuidePreviewResponse {
  confirm: false
  placesCount: number
  estimatedCost: number
  message: string
}

export interface GuideStartResponse {
  confirm: true
  jobId: string
  status: 'running'
  estimatedSeconds: number
  events: string
}

export interface GuideStatusRunning {
  status: 'running'
  stage: 'collect' | 'write' | 'page'
  progress?: StageProgress
  elapsedSeconds?: number
}

export interface GuideStatusDone {
  status: 'done'
  url?: string
  degraded?: boolean
  placesCount?: number
  guide: GuideSchema
  places: Place[]
  meta?: { budget?: Budget }
}

export interface GuideStatusError {
  status: 'error'
  error: string
  guide?: GuideSchema
  places?: Place[]
}

export type GuideStatusResponse = GuideStatusRunning | GuideStatusDone | GuideStatusError

// ---------------------------------------------------------------------------
// /api/reviews (README 3-3/4-1 — 정식 필드 목록은 백엔드가 아직 문서화하지 않음.
// 확인되지 않은 필드는 옵셔널로 두고 frontend-build-requests.md에 확정 요청을 남겼다.)
// ---------------------------------------------------------------------------

export interface PlaceReview {
  author: string
  rating: number
  text: string
  time: string
  language?: string
}

export interface ReviewsResponse {
  placeId: string
  reviews: PlaceReview[]
  /** 파생 신호: 평점 양극화, 한국인 리뷰 경향, 키워드 등(README 3-3). 정확한 필드명은 백엔드 확정 대기. */
  signals?: {
    polarized?: boolean
    koreanReviewTrend?: string
    keywords?: string[]
    [key: string]: unknown
  }
}

// ---------------------------------------------------------------------------
// /api/client-report (7절 자가 점검 보고)
// ---------------------------------------------------------------------------

export interface ClientReportCheck {
  id: string
  expected: unknown
  actual: unknown
  ok: boolean
}

export interface ClientReportPayload {
  turnId: string
  page?: string
  checks: ClientReportCheck[]
  errors: string[]
}

export interface ClientReportResult {
  ok: boolean
  stored: boolean
}
