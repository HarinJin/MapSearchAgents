---
name: map-search
description: 자연어 기반 지도 검색 에이전트 시스템. "노가리 까기 좋은 곳", "강남에서 판교 가는 길에 속이 편한 음식점" 같은 맥락적 검색을 처리합니다. 은어/맥락 해석은 Translator 에이전트가, 검색 실행은 scripts/run-search.js가 코드로 수행합니다.
triggers:
  - "근처"
  - "찾아줘"
  - "어디"
  - "맛집"
  - "카페"
  - "음식점"
  - "가는 길에"
  - "추천"
  - "이내"
  - "걸어서"
  - "차로"
  - "km"
  - "분 거리"
---

# Map Search - 자연어 지도 검색 스킬

자연어 쿼리를 받아 카카오/구글 지도 API로 장소를 검색하는 에이전트 오케스트레이터입니다.

## 처리 흐름 (전체 6단계)

과거 이 스킬은 Translator → MapSearch(전략 수립) → APIPicker(API 실행) → PlaceEnricher(영업시간)의 4단계 LLM 파이프라인이었습니다. **MapSearch/APIPicker/PlaceEnricher는 은퇴**했고, 그 역할은 `scripts/run-search.js`가 결정론적 코드로 수행합니다. 렌더링 검수 에이전트 PageValidator도 은퇴했고(2026-09-24), 그 역할은 대화형 앱의 자가 점검으로 흡수됩니다 (`.claude/agents-retired/`에 규칙 원본 보존). 정식 스키마는 `docs/pipeline-schema.md` 참조.

```
사용자 쿼리
    ↓
[1] 쿼리 분류 (단순/맥락/경로/복합 + 6개 시나리오)                    — Operator
    ↓
[2] Translator Agent — 은어/맥락/시간/거리 해석 → plan(JSON) 생성      — LLM
    (references/slang-*.md, references/strategy-*.md 참조)
    ↓
[3] node scripts/run-search.js --plan='{...}'                        — 코드
    geocode → 전략 실행 → 정규화 → 중복 제거 → 정렬 → 조건부 Google 보강
    ↓
[4] (결과 ≥5개 + 리뷰 데이터 확보) Insight Agent — 가이드 인사이트 생성  — LLM, 조건부
    (references/guide-schema.md 참조)
    ↓
[5] node scripts/validate-page-data.js --file=...                     — 코드
    ↓
[6] node scripts/generate-page.js --file=... --open                   — 코드
```

## 쿼리 분류

| 유형 | 패턴 | 처리 |
|------|------|------|
| simple | "강남역 근처 카페" | Translator(단순 확인) → run-search.js |
| contextual | "노가리 까기 좋은 곳" | **Translator**(은어 해석) → run-search.js |
| route | "강남에서 판교 가는 길에" | Translator(strategy=route) → run-search.js |
| complex | "강남에서 판교 가는 길에 속이 편한" | Translator(은어+route) → run-search.js |

## 은어/맥락 감지 키워드

### 음식 (→ references/slang-food.md)
- 속이 편한, 해장, 노가리, 가성비, 혼밥, 회식

### 공간 (→ references/slang-space.md)
- 작업하기 좋은, 힙한, 조용한, 뷰 좋은, 감성적인

### 활동 (→ references/slang-activity.md)
- 데이트, 혼술, 2차, 브런치

### 맥락 (→ references/slang-context.md)
- 20대, 30대, 직장인, 대학생, 가족

### 경로 키워드 (→ references/slang-distance.md)
- ~에서 ~가는 길에, ~와 ~ 사이에, 경유지, 중간에

### ⏰ 시간 조건 (→ references/slang-time.md)
- 지금, 현재, 영업중인, 문 연
- 오전/오후 N시, N시에
- 아침, 점심, 저녁, 밤, 새벽
- 늦게까지, 24시

## [2] Translator Agent

은어/맥락/시간/거리가 감지되면 호출합니다. MapSearch가 은퇴했으므로 반경/전략 결정도 이 단계에서 함께 이루어집니다.

```
Agent(
  subagent_type: "translator",
  prompt: |
    다음 쿼리의 은어/맥락/시간/거리를 해석해서 run-search.js plan을 만들어주세요.

    쿼리: {query}

    references/slang-*.md, references/strategy-*.md 파일들을 참조하세요.
)
```

**기대 출력** (run-search.js 입력 스키마 그대로):
```json
{
  "plan": {
    "query": "노가리 까기 좋은 곳",
    "provider": "kakao",
    "strategy": "radius",
    "origin": { "name": "강남역" },
    "keywords": ["호프", "포차", "펍"],
    "categoryCode": "FD6",
    "radius": 1000
  },
  "confidence": 0.95,
  "interpretation": "가볍게 술 마시며 수다 떨기 좋은 곳",
  "tags": ["분위기 좋은", "수다 떨기 좋은"],
  "suitability": ["친구 모임", "회식"],
  "disclaimer": null
}
```

전체 필드 정의는 `.claude/agents/translator.md`와 `docs/pipeline-schema.md`를 참조하세요.

## [3] run-search.js 실행

```bash
node scripts/run-search.js --plan='{"query":"...", "provider":"kakao", "strategy":"radius", "origin":{"name":"강남역"}, "keywords":["호프","포차"], "radius":1000}'
```

**출력** (`AgentResponse` 스키마, `docs/pipeline-schema.md` 참조):
```json
{
  "query": "노가리 까기 좋은 곳",
  "provider": "kakao",
  "places": [...],
  "totalCount": 12,
  "meta": { "apiCalls": 3, "cacheHits": 1, "strategyUsed": "radius", "duplicatesRemoved": 2, "enrichmentStatus": "none" }
}
```

시간 조건(`plan.timeCondition`)이 있으면 응답의 `timeCondition` 필드에 `parseTimeCondition()` 결과(타입 분류 + 안내 문구)가 채워집니다. 결과 ≥5개(또는 `plan.enrich:true`)면 `places[]`에 `rating`/`reviewCount`/`photoUrl`/`openNow`가 Google 보강으로 채워집니다.

**Insight를 호출할 예정이면 `--out=output/{slug}`를 사용**합니다:

```bash
node scripts/run-search.js --plan='{...}' --out=output/{slug}
```

stdout 출력은 그대로 유지되면서 `output/{slug}-enriched.json`(전체 `AgentResponse`)이 항상 저장되고, Google 보강이 실제로 실행됐다면 `output/{slug}-details-raw.json`(`{placeId, name, rating, reviews[]}[]` — Insight 입력)도 함께 저장됩니다. 보강이 실행되지 않으면 `details-raw.json`은 생성되지 않으므로 [4]를 건너뜁니다.

## [4] Insight Agent (조건부)

**자동 트리거 조건**: [3]을 `--out`으로 실행해 Google 보강이 일어나 `-details-raw.json`이 생성된 경우

```
Agent(
  subagent_type: "insight",
  prompt: |
    다음 검색 결과를 분석하여 가이드 인사이트를 생성해주세요.

    검색 맥락: {query + 조건}
    장소 데이터: output/{slug}-enriched.json (run-search.js 출력)
    리뷰 데이터: output/{slug}-details-raw.json

    references/guide-schema.md를 참조하여 출력하세요.
)
```

**기대 출력**: `guide-schema.md`의 `GuideSchema`를 따르는 JSON 객체
```json
{
  "sections": [
    {
      "id": "ocean-view",
      "icon": "🌅",
      "title": "오션뷰 & 선셋 맛집",
      "description": "바다 전망과 석양을 감상하며 식사할 수 있는 곳",
      "reason": "리뷰에서 뷰를 칭찬하는 리뷰가 많은 식당들이에요...",
      "placeIds": ["ChIJ_abc123"],
      "evidence": [...]
    }
  ],
  "tips": ["숙소에서 도보 가능한 식당: 5곳", ...],
  "warnings": [{ "placeId": "...", "placeName": "...", "text": "사전 예약 권장" }]
}
```

Insight Agent 출력은 `APP_DATA.guide`에 병합하여 `generate-page.js`로 HTML을 생성합니다.

## [5]-[6] 검증 + HTML 생성

```bash
node scripts/validate-page-data.js --file=output/data.json   # ERROR 0개 확인
node scripts/generate-page.js --file=output/data.json --open
```

## 렌더링 확인

별도 검수 에이전트는 없습니다(PageValidator 은퇴). 필드 검증은 [5]의 코드가 하고, 렌더링 자가 점검은 대화형 앱이 합니다. 터미널에서 HTML을 눈으로 확인할 때는 Aside CLI로 엽니다.

## 결과 통합

1. **중복 제거**: run-search.js가 place_url 기준으로 이미 처리
2. **정렬**: run-search.js가 전략별로 이미 정렬
3. **상위 10개** 선별
4. **형식화**: 사용자 친화적 응답

## 응답 형식

```markdown
📍 "{쿼리}" 검색 결과

1. **{장소명}**
   - 주소: {주소}
   - 카테고리: {카테고리}
   - 거리: {거리}m
   - [상세보기]({place_url})

2. ...

---
총 {n}개 장소를 찾았습니다.
```

## 신뢰도 처리

| confidence | 처리 |
|------------|------|
| 0.9+ | 바로 진행 |
| 0.7-0.89 | 진행, 해석 명시 |
| 0.5-0.69 | 진행, 불확실성 안내 |
| 0.5 미만 | 사용자 확인 요청 |

## References

- `references/slang-food.md` - 음식 관련 은어 사전
- `references/slang-space.md` - 공간 관련 은어 사전
- `references/slang-activity.md` - 활동 관련 은어 사전
- `references/slang-context.md` - 맥락(연령대, 직업) 사전
- `references/slang-time.md` - ⏰ 시간 조건 감지 사전
- `references/slang-distance.md` - 📏 거리/이동수단 키워드 사전
- `references/slang-travel-jp.md` - 🇯🇵 일본 여행 은어/맥락 사전 (돈키·오마카세 등 + 실무 맥락 + 평점 해석 기준)
- `references/strategy-radius.md` - 반경 검색 반경 결정 + 거점 실거리 전략 (이제 Translator가 참조)
- `references/strategy-route.md` - 경로 검색 반경/샘플링 결정 (이제 Translator가 참조)
- `references/api-commands.md` - 저수준 카카오/구글 API 명령어 (디버깅용, run-search.js가 내부적으로 대체)
- `references/api-google-places.md` - Google Places API 명령어
- `references/guide-schema.md` - 가이드 데이터 스키마 (Insight Agent 출력 계약)
- `docs/pipeline-schema.md` - Translator plan / run-search.js 출력 정식 스키마 (프로젝트 루트 docs/)

## 사용 예시

```
/map-search 강남역 근처 작업하기 좋은 카페
/map-search 노가리 까기 좋은 곳
/map-search 강남에서 판교 가는 길에 속이 편한 음식점
```

또는 자연어로:
```
"홍대 근처 힙한 카페 추천해줘"
"회식 장소 찾아줘 역삼역 근처"
```

### 📏 거리/경로 조건 예시 (point_travel / route 전략)

```
"숙소에서 5km 이내 맛집"
"걸어서 10분 이내 카페"
"차로 15분 거리 음식점"
"속초에서 광교까지 이동 중 맛집"
"서울에서 부산 가는 길에 휴게소 맛집"
```

### ⏰ 시간 조건 예시 (Translator가 plan.timeCondition + enrich:true 설정)

```
"지금 갈 수 있는 일식집 찾아줘"
"오후 4시인데 어디에서 저녁을 먹을까?"
"현재 영업중인 카페 추천해줘"
"늦게까지 하는 술집 없나?"
```
