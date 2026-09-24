# 에이전트 파이프라인 아키텍처

## 개요

자연어 쿼리를 받아 지도 검색을 수행하는 파이프라인입니다. 은어/맥락 해석은 LLM 에이전트(Translator)가 담당하고, 검색 실행(geocode/전략 실행/정규화/중복 제거/정렬/보강)은 결정론적 스크립트 `scripts/run-search.js`가 코드로 수행합니다.

과거에는 Translator → MapSearch(전략 수립) → APIPicker(API 실행) → PlaceEnricher(영업시간 안내)까지 4개의 LLM 에이전트가 순차 호출되었습니다. MapSearch/APIPicker/PlaceEnricher는 **은퇴**했고, 그 역할은 run-search.js로 이관되었습니다 — 각 쿼리마다 3개의 LLM 호출과 다수의 개별 Bash 호출이 필요했던 것이, 이제는 1개의 LLM 호출(Translator)과 1개의 스크립트 실행(run-search.js)으로 줄었습니다. 은퇴된 에이전트의 원본 규칙은 `.claude/agents-retired/`에 보존되어 있습니다.

## 파이프라인 흐름 (전체 7단계)

```
사용자 쿼리
    |
    v
[1] 쿼리 분류 -------> Operator가 시나리오 + queryType 판단
    |                  (예: "노가리 까기 좋은 곳" → contextual)
    v
[2] Translator ------> 은어/맥락/시간/거리 해석, provider/전략 결정 → plan(JSON)
    | (LLM)            (예: "노가리" → 호프/포차 키워드, radius 전략, radius=1000)
    v
[3] run-search.js ---> geocode → 전략 실행(radius/route/point_travel) →
    | (코드)           정규화 → 중복 제거 → 정렬 → 조건부 Google 보강
    |                  scripts/run-search.js (내부적으로 kakao/google 스크립트 호출, 파일 캐시 자동)
    v
[4] Insight Agent ---> (결과 ≥5개 + 리뷰 데이터 확보 시에만) 리뷰 분석, 카테고리 생성, 번역
    | (LLM, 조건부)     Phase 1A: 카테고리 + placeIds 매핑
    |                  Phase 1B: 팁 + 주의사항 생성
    |                  Phase 2: 증거 추출 + 번역
    v
[5] validate-page-data.js -> APP_DATA 필수 필드 사전 검증 + 자동 수정
    | (코드)
    v
[6] generate-page.js ------> HTML 생성 (Leaflet 지도, 3패널, API 키 제거)
    | (코드)
    v
[7] PageValidator Agent ----> 브라우저 렌더링/의미 검증 (JS 에러, 장소 개수, displayCoverage)
      (LLM)
```

## 에이전트/스크립트 역할

| 단계 | 이름 | 유형 | 역할 | 입력 | 출력 |
|------|------|------|------|------|------|
| [2] | **Translator** | LLM | 은어/맥락/시간/거리 해석 → plan 생성 | 원본 쿼리 | `plan`(camelCase, run-search.js 입력) + confidence/tags/suitability/disclaimer |
| [3] | **run-search.js** | 코드 | geocode, 검색 실행, 정규화, 중복 제거, 정렬, 조건부 보강 | Translator의 `plan` | `AgentResponse`(places, meta, route) |
| [4] | **Insight Agent** | LLM, 조건부 | 리뷰 분석, 카테고리/팁/주의사항 생성 (한국어) | run-search.js 출력 + 리뷰 원본 | `GuideSchema` (sections/tips/warnings) |
| [5] | **validate-page-data.js** | 코드 | APP_DATA 필수 필드 검증 + 자동 수정 | APP_DATA | ERROR/WARNING 목록 |
| [6] | **generate-page.js** | 코드 | 포터블 HTML 생성 | APP_DATA | HTML 파일 |
| [7] | **PageValidator** | LLM | 브라우저 렌더링/의미 검증 | 생성된 HTML | valid/errors 요약 |

정식 스키마 정의(Translator plan, run-search.js 출력, guide-schema 참조)는 `docs/pipeline-schema.md`를 참조하세요.

## 핵심 설계 결정

1. **레퍼런스 기반 해석**: 은어 사전(`.claude/skills/map-search/references/slang-*.md`) 기반으로 할루시네이션 방지
2. **LLM 호출은 해석에만 사용**: 검색 실행/정규화/정렬/중복 제거처럼 결정론적인 작업은 전부 `run-search.js` 코드로 수행 — 같은 입력이면 항상 같은 절차로 실행되고, 파일 캐시로 재실행 비용도 낮음
3. **Provider 분기**: 카카오 기본(국내), Google은 시간 정보/평점/사진이 필요하거나 해외일 때 사용 (비용 절약)
4. **JSON 템플릿 기반**: 자동 HTML 생성으로 일관성 유지
5. **단일 책임**: 각 단계가 1가지 작업만 담당 (해석 / 실행 / 인사이트 생성 / 검증 / 렌더링)

## 지원하는 검색 유형

- **simple**: "강남역 근처 카페"
- **contextual**: "노가리 까기 좋은 곳" (은어 포함)
- **route**: "강남에서 판교 가는 길에" (경로 기반, `plan.strategy: "route"`)
- **point_travel**: "숙소에서 5km 이내" (실거리 기반, `plan.strategy: "point_travel"`)
- **complex**: 경로 + 맥락 복합

## 시나리오 (교차 가능)

일상, 여행, 육아/가족, 시간 기반, 반려동물, 운동/액티비티
