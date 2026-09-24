# Pipeline Schema — 정식 계약 문서

이 문서는 새 파이프라인의 두 경계(Translator → run-search.js, run-search.js → 이후 단계)에서 오가는 데이터의 **정식 스키마**를 정의합니다. 에이전트 문서(`.claude/agents/*.md`)나 스킬 문서(`.claude/skills/**`, `CLAUDE.md`)의 스키마 설명이 이 문서와 다르면 이 문서가 우선합니다.

파이프라인 전체 흐름은 `docs/pipeline-overview.md`를 참조하세요.

## 1. Translator 출력 (= run-search.js 입력) — `plan`

Translator 에이전트(`.claude/agents/translator.md`)가 생성하는 JSON의 `plan` 필드는 `node scripts/run-search.js --plan='{...}'`에 **그대로** 전달됩니다. camelCase만 사용합니다.

```typescript
interface SearchPlan {
  query: string;                                    // 원본 쿼리 또는 대표 키워드
  provider?: "kakao" | "google";                    // 기본 "kakao"
  strategy?: "radius" | "route" | "point_travel";   // 기본 "radius"
  origin: { name: string } | { lat: number; lng: number; name?: string };
  destination?: { name: string } | { lat: number; lng: number; name?: string }; // route 전략만 필수
  keywords?: string[];                              // 비어있으면 query를 fallback 키워드로 사용
  categoryCode?: string | null;                     // kakao + radius 전략에서만 적용
  radius?: number;                                   // meters, 기본 2000
  distanceThreshold?: number;                        // meters, point_travel 전략 필수
  travelMode?: "walking" | "driving" | null;         // point_travel 전략, distance-matrix filter에 사용
  timeCondition?: string | { originalText: string } | null; // 원문 텍스트. run-search가 parseTimeCondition()으로 자동 분류
  maxResults?: number;                               // 기본 15
  enrich?: boolean | null;                           // null=자동(결과 ≥5개), true=강제, false=금지
  noCache?: boolean;                                 // 이 plan의 모든 API 호출에서 캐시 우회 (보통 비워둠, Operator가 CLI --no-cache로 전역 제어)
  language?: string;                                  // BCP-47 언어 코드, 기본 "ko" — google 결과 현지화(장소명 등)에 사용
  region?: string;                                    // CLDR 지역 코드, 기본 "KR" — google Text Search 결과 지역화에 사용
}
```

### provider=google의 radius/point_travel 전략은 Text Search를 사용

`provider: "google"`이고 `strategy`가 `radius` 또는 `point_travel`이면, run-search.js는 키워드당 `scripts/google-places.js`의 `textSearch()`(Places API New `places:searchText`, `locationBias`/`locationRestriction` circle)를 1회 호출해 다건의 결과를 받습니다. (과거 `findPlace`/Find Place From Text는 키워드당 top-1 결과만 반환했던 구조적 한계가 있었고, 이는 더 이상 radius/point_travel 검색에 사용되지 않습니다 — `findPlace`는 origin/destination 이름 지오코딩과 개별 장소 보강(`enrich`)에서만 계속 사용됩니다.) `route` 전략(해외)은 기존대로 `searchAlongRoute()`(Search Along Route)를 사용하며, `plan.language`가 여기에도 적용됩니다.

### 전략(strategy)별 필수/무시 필드

| strategy | origin | destination | categoryCode | distanceThreshold | travelMode |
|----------|--------|-------------|-------------|--------------------|------------|
| `radius` | 필수 | 사용 안 함 | kakao일 때만 적용 | 무시됨 | 무시됨 |
| `route` | 필수 | 필수 | 무시됨 | 무시됨 | 선택(기본 DRIVE) — google일 때 `toGoogleTravelMode`로 변환, kakao는 무시 |
| `point_travel` | 필수 | 사용 안 함 | 무시됨 | 필수 | 필수(없으면 필터 결과가 정렬만 되고 모드 표시가 비어있음) |

### 폐기된 필드 (더 이상 사용하지 않음)

과거 Translator 스키마(snake_case)에 있던 아래 필드들은 run-search.js 이관 이후 **더 이상 출력하지 않습니다**:

| 폐기된 필드 | 대체 방식 |
|------------|----------|
| `search_keywords` | `plan.keywords` (camelCase) |
| `category_codes` (배열) | `plan.categoryCode` (단일 문자열, kakao+radius에서만) |
| `time_condition.type` / `.filter` / `.check_closing_soon` | `plan.timeCondition`에 원문 문자열만 전달 — run-search가 `scripts/types/enrichment.js`의 `parseTimeCondition()`으로 타입까지 자동 분류 |
| `requires_enrichment` | `plan.enrich` (시간 조건이 있으면 Translator가 `true`로 강제 설정) |
| `distanceMode` | `plan.strategy` (`route`/`point_travel`/`radius`) |
| `requires_distance_filter` | strategy가 `point_travel`이면 항상 자동 실행됨 — 별도 플래그 불필요 |

### plan 밖의 메타데이터

`plan`과 나란히, run-search에는 전달되지 않지만 Operator의 응답 포맷에 쓰이는 필드:

```typescript
interface TranslatorOutput {
  plan: SearchPlan;              // 또는 다중 계획일 때 plans: {plan, tripRole, dayGroup, areaGroup}[]
  confidence: number;            // 0.0 ~ 1.0
  interpretation: string;        // 사용자에게 보여줄 해석 설명
  tags: string[];                // 카드 표시용 태그
  suitability: string[];         // 카드 표시용 적합성 라벨
  disclaimer: string | null;     // 한계 안내 문구
}
```

다중 계획(여행 코스 등)은 `.claude/agents/translator.md`의 "다중 계획" 섹션을 참조하세요.

## 2. run-search.js 출력 — `AgentResponse`

`node scripts/run-search.js --plan='...'` (또는 `--file=`, stdin)의 표준 출력은 아래 스키마를 따릅니다. 정의는 `scripts/types/place.js`의 `AgentResponseSchema`/`createAgentResponse()`에 있습니다.

```typescript
interface AgentResponse {
  query: string;
  processedQuery: string;
  queryType: "simple" | "contextual" | "route" | "complex";
  scenarios: string[];                 // 교차 시나리오 표시 (Operator가 후처리로 채울 수 있음)
  confidence: number;

  provider: "kakao" | "google";
  distanceMode: "route" | "point_travel" | null;   // strategy와 동일한 값 (radius일 때 null)
  distanceThreshold: number | null;
  travelMode: "driving" | "walking" | null;

  searchParams: {
    location: { name: string | null; lat: number; lng: number };
    destination: { name: string | null; lat: number; lng: number } | null;
    radius: number;
    keywords: string[];
    categoryCode: string | null;
    sort: "accuracy";
  };

  places: Place[];        // 아래 3번 참조
  totalCount: number;     // maxResults로 자르기 전의 전체 후보 수

  summary: string;
  contextNote: string | null;
  limitations: string[];
  followUpQuestions: string[];

  timeCondition: TimeCondition | null;   // scripts/types/enrichment.js의 parseTimeCondition() 결과

  meta: {
    apiCalls: number;
    cacheHits: number;
    strategyUsed: "radius" | "route" | "point_travel";
    duplicatesRemoved: number;
    enrichmentStatus: "none" | "complete";
    errors?: { step: string, error: string }[];   // 부분 실패 집계 (하위 검색 일부가 실패해도 결과가 있으면 여기 기록되고 throw되지 않음)
  };

  route?: {                // strategy가 route일 때만 존재. 반드시 polyline 보존 — 직접 보간 금지
    origin: { lat: number; lng: number; name: string | null };
    destination: { lat: number; lng: number; name: string | null };
    polyline: string;          // encoded polyline
    decodedPoints: { lat: number; lng: number }[];
  };
}
```

### Place 스키마

`scripts/types/place.js`의 `normalizeKakaoPlace()` / `normalizeGooglePlace()`가 생성하는 통합 스키마. 전체 필드는 해당 파일 참조. 핵심 필드:

| 필드 | 설명 |
|------|------|
| `id`, `displayName`, `formattedAddress`, `roadAddress` | 식별/주소 |
| `lat`, `lng`, `location.{latitude,longitude}` | 좌표 |
| `categoryCode`, `categoryName`, `categoryGroupName`, `detailCategory` | 카테고리 |
| `placeUrl` | 지도 링크 (필수 — 항상 표시) |
| `distance` | 검색 중심점으로부터의 직선거리(m). radius/route 전략에서 채워짐 |
| `travelDistance`, `travelDuration`, `travelMode` | point_travel 전략에서 실거리 필터링 결과 |
| `rating`, `reviewCount`, `photoUrl`, `openNow`, `editorialSummary` | Google 보강 결과 (`enrich` 트리거 시에만 채워짐) |
| `routeSegment`, `distanceFromStart` | route 전략에서 경로상 위치 |
| `tags`, `suitability`, `disclaimer` | Translator의 `tags`/`suitability`/`disclaimer`를 Operator가 장소별로 복제해 넣을 수 있음 (run-search 자체는 빈 배열/null로 둠) |

### TimeCondition 스키마

`scripts/types/enrichment.js`의 `parseTimeCondition()` 반환값:

```typescript
interface TimeCondition {
  type: "now" | "specific_time" | "day_part" | "none";
  originalText: string;
  hour?: number;
  minute?: number;
  dayPart?: "morning" | "lunch" | "afternoon" | "dinner" | "night" | "latenight";
  startHour?: number;
  endHour?: number;
  userGuidance: string;   // 사용자에게 보여줄 안내 문구 (한국어)
}
```

## 3. Insight Agent 출력 — `GuideSchema`

### 입력 파일 경계 (run-search.js → Insight)

`node scripts/run-search.js --out=<prefix>`로 실행하면 Insight Agent의 입력이 될 파일을 디스크에 저장합니다:

| 파일 | 항상 저장? | 내용 |
|------|-----------|------|
| `{prefix}-enriched.json` | 항상 | 전체 `AgentResponse`(2번 스키마) |
| `{prefix}-details-raw.json` | Google 보강(`enrich`)이 실행된 경우만 | `{ placeId: string, name: string, rating: number \| null, reviews: Review[] }[]` |

`Review` 항목의 스키마: `{ author: string, rating: number, text: string, time: string, language: string }` (Google Places Details API의 `reviews` 필드를 그대로 매핑).

`APP_DATA.guide`에 병합되는 가이드 데이터의 전체 스키마는 `.claude/skills/map-search/references/guide-schema.md`를 참조하세요 (본 문서에서 중복 정의하지 않음). 핵심 계약:

- `sections[].placeIds`는 `run-search.js` 출력의 `places[].id`를 참조해야 한다.
- `evidence[].placeId` / `warnings[].placeId`도 동일하게 `places[].id`를 참조해야 한다.

## 4. generate-page.js 입력 — `APP_DATA`

`APP_DATA`는 `AgentResponse`(2번)에 `guide`(3번, 있는 경우)를 병합한 형태입니다. 필수 필드 검증은 `node scripts/validate-page-data.js`가 코드로 수행하며, 검증 규칙은 스크립트 자체와 `.claude/agents-retired/page-validator.md`의 "Critical Fields" 표(은퇴한 에이전트 문서지만 필드 규칙은 유효)를 참조하세요 (이 문서는 검증 규칙을 중복 정의하지 않습니다).

## 캐시

모든 API 호출은 `scripts/utils/cache.js`의 파일 캐시(`.cache/{namespace}/{sha1(params)}.json`)를 경유합니다. TTL은 API 카테고리별로 다르며(`geocode` 30일, `google-find`/`google-details` 7일, `route`/`distance-matrix` 1일, `keyword`/`category` 6시간), `run-search.js --no-cache` 또는 `plan.noCache`로 우회할 수 있습니다. `meta.apiCalls`/`meta.cacheHits`로 캐시 적중률을 확인할 수 있습니다.
