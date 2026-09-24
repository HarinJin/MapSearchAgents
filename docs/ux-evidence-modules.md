# 증거 UI 모듈 명세 (Evidence UI Modules)

> 구현자용 정밀 명세. 구현 에이전트는 이 문서 하나만 읽고 모듈을 구현할 수 있어야 한다.
> 대상 코드: `app/server.mjs`, `app/public/app.js`, `scripts/google-places.js`, `scripts/run-search.js`, `scripts/types/place.js`.

## 0. 배경과 설계 원칙

### 0.1 해결하려는 문제

현재 앱은 장소를 **나열**하고, 답변 카드(`answer.summary` + 전역 `conditions`)로 "무엇을 찾았는지"만 말한다. 사용자 불만의 핵심은 세 가지다.

1. **수치에 맥락이 없다.** `⭐4.3 (5,234)`는 이 값이 이 결과 집합에서 높은 편인지 낮은 편인지 알 수 없다. 가격대는 아예 안 보인다.
2. **이상치를 사람이 직접 찾아야 한다.** "평점은 높은데 한국인에게 유독 박한 집"을 알려면 장소를 하나하나 열어 리뷰를 눈으로 읽어야 한다.
3. **AI가 해석한 조건이 그 장소에서 어떻게 확인됐는지 증거가 없다.** `conditions`는 전역이고 `placeNotes`는 자유 텍스트라, "이 조건이 이 장소에서 충족됐다"는 카드 단위 근거 연결이 끊겨 있다.

세 모듈은 각각 이 세 문제에 대응한다. **"수집했으면 반드시 표시한다"** (CLAUDE.md 결과 통합 규칙 7)를 카드 안에서 실현하는 것이 목표다.

### 0.2 공통 정직성 원칙 (모든 모듈에 적용)

- **집합 상대성 명시**: 분포/순위는 항상 "이 결과 N곳 중"으로 라벨링한다. 도시 전체 순위인 것처럼 보이게 하지 않는다.
- **표본 한계 명시**: Google 리뷰는 장소당 최대 5개이며 Google이 선별한 것이다. 5개로 비율(%)을 계산하지 않는다. "표시된 5개 중 2개"라고 쓰지 "40%"라고 쓰지 않는다.
- **출처 태깅**: 모든 증거는 `api`(결정론적) / `review`(리뷰 원문 근거) / `inference`(LLM 추론) 중 하나로 출처를 표시한다.
- **모름을 숨기지 않음**: 확인 불가한 조건은 조용히 버리지 않고 `unknown` + 이유로 표시한다 (기존 `searchable:false` 규칙의 연장).

---

## 1. Google Places API (New) SKU 검증 결과 (모듈 1 비용 판단의 근거)

### 1.1 필드별 SKU 티어 (2026-07 기준, 공식 문서 확인)

출처: [Place Data Fields (New)](https://developers.google.com/maps/documentation/places/web-service/data-fields), [Usage and Billing](https://developers.google.com/maps/documentation/places/web-service/usage-and-billing).

| SKU 티어 | 포함 필드 (이 프로젝트 관련) |
|---------|------------------------------|
| **Essentials (IDs Only)** | `id`, `photos` |
| **Essentials** | `formattedAddress`, `shortFormattedAddress`, `location`, `types` |
| **Pro** | `displayName`, `googleMapsUri`, `primaryType`, `primaryTypeDisplayName` |
| **Enterprise** | `rating`, `userRatingCount`, `currentOpeningHours`, `regularOpeningHours`, `priceLevel` |
| **Enterprise + Atmosphere** | `priceRange`, `reviews`, `editorialSummary`, `paymentOptions`, `dineIn`, `outdoorSeating`, `allowsDogs`, `goodForChildren`, `restroom` |

**과금 규칙**: 요청은 fieldMask에 포함된 필드 중 **가장 높은 티어**로 과금된다. Essentials+Pro 필드를 섞으면 Pro로 과금된다.

### 1.2 Text Search (New) 티어별 단가

| 티어 | 단가 | 월 무료 한도 (2025-03 이후) |
|------|------|------------------------------|
| Text Search Pro | $32 / 1,000 | 5,000 |
| Text Search Enterprise | $35 / 1,000 | 1,000 |
| Text Search Enterprise + Atmosphere | $40 / 1,000 | 1,000 |

### 1.3 현재 fieldMask의 실제 과금 티어 — **코드 주석이 틀렸다**

`scripts/google-places.js`의 `textSearch()` (line 692–696) fieldMask:

```
places.id, places.displayName, places.formattedAddress, places.location,
places.types, places.rating, places.userRatingCount, places.googleMapsUri,
places.currentOpeningHours.openNow
```

필드별 티어:

| 필드 | 티어 |
|------|------|
| `places.id` | Essentials (IDs Only) |
| `places.formattedAddress` / `places.location` / `places.types` | Essentials |
| `places.displayName` / `places.googleMapsUri` | Pro |
| `places.rating` | **Enterprise** |
| `places.userRatingCount` | **Enterprise** |
| `places.currentOpeningHours.openNow` | **Enterprise** |

→ **최고 티어 = Enterprise → 실제 과금은 $35 / 1,000이다.**

코드 주석은 이렇게 주장한다:

```js
// Pro SKU field mask ONLY. ... Rating/review count/openNow
// are Pro-tier fields and safe to keep.
```

이는 **사실과 다르다.** `rating`, `userRatingCount`, `currentOpeningHours`는 셋 다 Enterprise 티어다. 이미 이 콜은 Enterprise로 과금되고 있으며, 앱 예산 모델(`GOOGLE_DAILY_SEARCH_CAP=150`/일 ≈ 4,500/월)은 Enterprise 월 무료 한도(1,000)를 초과한다. `searchAlongRoute()` (line 581) 도 `currentOpeningHours`/`rating`/`userRatingCount`를 포함하므로 동일하게 Enterprise 티어다.

> **팀 리드 보고 항목**: `google-places.js:692–696`의 주석과 `server.mjs:614–616`의 "Pro" 전제를 정정해야 한다. 이 명세의 비용 판단은 정정된 사실(현재 = Enterprise)을 전제로 한다.

### 1.4 priceLevel 추가 권고 — **무료로 추가 가능**

`priceLevel`은 Enterprise 티어다. 현재 콜은 **이미 Enterprise**이므로 `places.priceLevel`을 fieldMask에 추가해도 **한계 비용은 $0** (티어 변동 없음). 따라서 모듈 1은 priceLevel을 무료로 얻는다.

**추가할 것**: `places.priceLevel` (enum, Enterprise). 텍스트 검색·SAR 양쪽 fieldMask에.
**추가하지 말 것**: `places.priceRange`(실화폐 min/max), `places.reviews`, `places.editorialSummary`, `places.paymentOptions` — 모두 Enterprise+Atmosphere로 콜당 $40/1000로 티어를 올린다. priceLevel(0–4 enum)만으로 분포 스트립에 충분하다.

`priceLevel` 응답 값(enum): `PRICE_LEVEL_FREE`, `PRICE_LEVEL_INEXPENSIVE`, `PRICE_LEVEL_MODERATE`, `PRICE_LEVEL_EXPENSIVE`, `PRICE_LEVEL_VERY_EXPENSIVE`, 또는 미제공 시 필드 없음/`PRICE_LEVEL_UNSPECIFIED`.

---

## 2. 모듈 1 — 분포 스트립 (수치 컨텍스트)

### 2.1 목적 (한 줄)

검색 결과 집합 안에서 각 장소의 평점·리뷰수·가격대가 어디쯤인지 카드 내 인라인 초소형 시각화로 즉시 보여준다.

### 2.2 데이터 가용성 표

| 필드 | 출처 | 비용 | 한계 |
|------|------|------|------|
| `rating` (0–5) | textSearch/SAR (Enterprise, 기존) | $0 추가 (이미 요청) | Kakao는 항상 null (보강 전) |
| `reviewCount` (int) | textSearch/SAR (Enterprise, 기존) | $0 추가 (이미 요청) | Kakao는 항상 null |
| `priceLevel` (enum 0–4) | textSearch/SAR (Enterprise, **신규 추가**) | **$0 추가** (§1.4) | 상당수 장소가 미제공. Kakao 없음 |

Kakao 결과(국내)는 세 값이 모두 null이다 → 모듈 1은 **provider=google 결과에서만** 동작하고, Kakao에서는 스트립을 렌더하지 않는다(빈 공간 대신 아예 생략).

### 2.3 파생 계산 의사코드

집합은 **현재 응답의 `response.places`** (최대 maxResults ≈ 15–20)로 한정한다. 클라이언트에서 계산한다(서버 왕복 없음).

```
function computeDistributionContext(places):
    rated = places.filter(p => p.rating != null)
    counted = places.filter(p => p.reviewCount != null)

    # 표본이 너무 작으면 분포는 무의미 → 원시값만 표시(스트립 숨김)
    if rated.length < 4:  ratingStrip = null
    else:
        rMin = min(rated.rating); rMax = max(rated.rating)
        rMedian = median(rated.rating)
        # 위치는 집합 min–max 정규화 (0..1). rMin==rMax면 0.5
        for p in rated:
            p._ratingPos = (rMax==rMin) ? 0.5 : (p.rating - rMin)/(rMax - rMin)

    if counted.length < 4: countStrip = null
    else:
        # 리뷰수는 극단적으로 skew → log 스케일
        logs = counted.map(p => log10(max(1, p.reviewCount)))
        cMin = min(logs); cMax = max(logs)
        for p in counted:
            lv = log10(max(1, p.reviewCount))
            p._countPos = (cMax==cMin) ? 0.5 : (lv - cMin)/(cMax - cMin)

    return { rMin, rMax, rMedian, cMaxRaw: max(counted.reviewCount) }
```

**priceLevel 매핑** (표시용):

```
PRICE_LEVEL_FREE/INEXPENSIVE -> "저렴 (¥)"      배지색 green
PRICE_LEVEL_MODERATE         -> "보통 (¥¥)"     배지색 amber
PRICE_LEVEL_EXPENSIVE        -> "비쌈 (¥¥¥)"    배지색 orange
PRICE_LEVEL_VERY_EXPENSIVE   -> "매우 비쌈 (¥¥¥¥)" 배지색 red
미제공                        -> 배지 생략
```
(통화 기호는 provider/region으로: 일본이면 ¥, 국내 google이면 ₩. region은 `response.searchParams` 맥락에 없으므로 provider=google + 좌표가 일본 범위(lat 24–46, lng 122–154)면 ¥, 그 외 $ 로 폴백. 정확한 통화는 확정 불가하므로 기호는 상대적 가격대 표시 용도로만 쓰고 실제 금액을 지어내지 않는다.)

### 2.4 일본 평점 보정 시각 반영

`slang-travel-jp.md` 기준: 4.0+ = 매우 우수, 3.5–4.0 = 준수, <3.5 = 평이. 일본 사용자는 평점을 짜게 준다.

**표현 방법 (숫자를 재계산하지 않고 오버레이로만)**:
- 스트립의 **배경 눈금**을 일본 기준으로 착색: 4.0 지점에 "우수" 경계선, 3.5 지점에 "준수" 경계선을 그린다(한국 기준 스트립은 없음 — 국내는 애초에 rating이 Kakao null이라 스트립 자체가 안 뜸).
- rating ≥ 4.0인 일본 장소에 `일본 기준 우수` 작은 라벨을 붙인다.
- **금지**: rating 숫자 자체를 보정해 4.3을 4.8처럼 보이게 하는 것. 원시값은 그대로 두고 해석 라벨만 얹는다.

일본 판별: provider=google AND 좌표가 일본 범위. 아니면 보정 라벨 미표시.

### 2.5 UI 스케치 (카드 내 인라인, `mini-meta` 아래)

```
┌───────────────────────────────────────────────┐
│ ① Ichiran Shibuya                   음식점 · 라멘 │
│    1-22-7 Jinnan, Shibuya City                  │
│    ⭐4.3 (5,234)   🟢 영업중   420m               │
│    평점  3.1 ●──────────◆────── 4.6   이 결과 12곳 중 │
│              └ 3.5준수  4.0우수(일본기준)          │
│    리뷰  ▮▮▮▮▮▮▮▮▯▯  5.2천 (최다 8.1천)            │
│    💴 보통 (¥¥) · 일본 기준 우수                   │
└───────────────────────────────────────────────┘
```

- **평점 스트립**: 가로 트랙에 집합 min(왼쪽)–max(오른쪽), 이 장소 값 `◆` 마커. 중앙값 `│` 얇은 눈금. 오른쪽에 "이 결과 N곳 중" 라벨 필수.
- **리뷰 스트립**: log 스케일 채움 바 + "N천 (최다 M천)". 최다값을 병기해 집합 상대성을 명시.
- **가격 배지**: priceLevel 있을 때만.

접근성: 스트립은 순수 시각 보조. 스크린리더용 `aria-label="평점 4.3, 이 결과 12곳 중 상위권"` 제공. 색만으로 정보 전달하지 않도록 텍스트 라벨 병기.

### 2.6 API 계약 변경 (diff)

**서버**: `scripts/google-places.js` 두 곳의 fieldMask에 `places.priceLevel` 추가.

```diff
  # textSearch() (line ~696)
- 'X-Goog-FieldMask': 'places.id,places.displayName,places.formattedAddress,places.location,places.types,places.rating,places.userRatingCount,places.googleMapsUri,places.currentOpeningHours.openNow'
+ 'X-Goog-FieldMask': 'places.id,places.displayName,places.formattedAddress,places.location,places.types,places.rating,places.userRatingCount,places.priceLevel,places.googleMapsUri,places.currentOpeningHours.openNow'
```

```diff
  # searchAlongRoute() (line ~581)
- 'X-Goog-FieldMask': 'places.id,...,places.userRatingCount,places.currentOpeningHours,places.types,places.googleMapsUri,places.photos,routingSummaries'
+ 'X-Goog-FieldMask': 'places.id,...,places.userRatingCount,places.priceLevel,places.currentOpeningHours,places.types,places.googleMapsUri,places.photos,routingSummaries'
```

응답 매핑에 `priceLevel` 추가 (textSearch/SAR의 `.map(place => ...)` 및 `googlePlaceResultToRaw` 경유):

```diff
  # google-places.js textSearch/searchAlongRoute 결과 매핑
    rating: place.rating ?? null,
    reviewCount: place.userRatingCount ?? null,
+   priceLevel: place.priceLevel ?? null,   // enum string
```

```diff
  # run-search.js googlePlaceResultToRaw()
    user_ratings_total: p.reviewCount,
+   price_level: p.priceLevel,
```

`scripts/types/place.js` `normalizeGooglePlace()`에 `priceLevel` 정규화 추가 (신규 필드):

```diff
    rating,
    reviewCount,
    photoUrl,
+   priceLevel: rawPlace.price_level ?? null,   // "PRICE_LEVEL_MODERATE" 등 enum 또는 null
```
(`normalizeKakaoPlace`에도 `priceLevel: null` 기본값 추가해 스키마 일관성 유지.)

**프론트엔드 응답 형태는 변하지 않는다** — `place.rating`/`place.reviewCount`/`place.priceLevel`이 이미 각 place에 있으므로, 분포 계산과 렌더는 순수 클라이언트 로직이다. 서버 API 계약(엔드포인트/JSON shape)은 place에 필드 하나 느는 것 외 변경 없음.

### 2.7 정직성 규칙

- 스트립 라벨에 **반드시** "이 결과 N곳 중"을 넣는다. "상위 X%" 같은 도시 전체 순위 뉘앙스 금지.
- 표본 < 4곳이면 스트립을 숨기고 원시값만 표시(분포 판단 불가).
- 일본 보정은 **라벨 오버레이**로만. rating 숫자 재계산 금지.
- priceLevel 통화 금액을 지어내지 않는다. 상대 가격대(¥/¥¥/¥¥¥)만.

### 2.8 구현 난이도 / 순서

**난이도: 낮음–중.** fieldMask 1줄 추가(서버) + 클라이언트 계산/렌더. 신규 엔드포인트 없음, 신규 비용 없음.
**순서: 1순위 (먼저 구현).** 순수 이득 — 이미 수집 중인 데이터를 표시만 하는 것이라 "수집했으면 표시한다" 위반을 즉시 해소한다.

---

## 3. 모듈 2 — 리뷰 근거 온디맨드 (이상치 감지 포함)

### 3.1 목적 (한 줄)

카드의 "리뷰 근거 보기" 클릭 시 Place Details 1콜로 리뷰 최대 5개를 가져와, 양극화·한국어 저점·조건 키워드 신호와 함께 표시한다.

### 3.2 데이터 가용성 표

| 필드 | 출처 | 비용 | 한계 |
|------|------|------|------|
| `reviews[]` `{author, rating, text, time, language}` | `getPlaceDetails()` (레거시 Place Details, Atmosphere) | 콜당 ~$0.017–0.025 (프로젝트 작업 수치 `GUIDE_COST_PER_PLACE=0.025`) | **장소당 최대 5개**, Google이 "가장 관련성 높은" 순으로 선별 — 무작위/최신 표본 아님 |
| `rating` / `reviewCount` (집계) | 동일 details 응답 또는 place에 기존 | 위 콜에 포함 | 집계는 수천 건 기반, 리뷰 5개는 표본 |
| `language` / `original_language` / `translated` | details reviews (일부는 **매핑 확장 필요**, §3.5) | 위 콜에 포함 | 언어 코드 신뢰도 Google 의존 |

> **주의**: `getPlaceDetails()`는 **레거시** Places API(`maps.googleapis.com/maps/api/place/details/json`)를 쓴다. `language=ko`로 호출되어 리뷰가 한국어로 자동 번역되어 올 수 있다. 이 명세는 원문/번역/원어 구분을 위해 리뷰 매핑 확장을 요구한다(§3.5).

### 3.3 파생 신호 설계 (의사코드)

```
function deriveReviewSignals(reviews, aggregateRating):
    n = reviews.length                      # 보통 ≤ 5
    lowInSample = reviews.filter(r => r.rating != null && r.rating <= 2)

    # (a) 양극화 경고 — 집계는 높은데 표시 표본에 저점 존재
    polarization = null
    if aggregateRating != null and aggregateRating >= 4.0 and lowInSample.length >= 1:
        polarization = {
            triggered: true,
            aggregateRating,               # 4.3
            lowCount: lowInSample.length,  # 2
            sampleSize: n                  # 5
        }
        # 라벨은 반드시 "표시된 N개 중 M개가 ≤2점" — 절대 "M/N %" 아님

    # (b) 한국어 리뷰 분리
    ko = reviews.filter(r => (r.originalLanguage || r.language) == 'ko')
    korean = null
    if ko.length >= 1:
        koAvg = mean(ko.rating)
        otherAvg = mean(reviews.filter(not ko).rating)  # 비교용, 표본 작음
        korean = {
            count: ko.length,
            sampleAvg: round1(koAvg),
            skewsLow: (otherAvg != null and koAvg <= otherAvg - 0.8)   # 임계 0.8점
        }

    # (c) 조건 키워드 하이라이트 — 검색 조건/상시 키워드
    HL = ['주차','현금','カード','現金','영어','English','예약','웨이팅','줄','금연','흡연']
    keywordHits = []
    for i, r in enumerate(reviews):
        for kw in HL:
            if r.text and kw in r.text:
                keywordHits.push({ keyword: kw, reviewIndex: i })

    return { polarization, korean, keywordHits }
```

**정직성 임계 주의**: (a) 양극화는 리뷰 5개가 Google 선별이라 대표성이 없다. 신호는 "이 표본에 저점이 섞여 있으니 열어 보라"는 **탐색 유도**이지 통계가 아니다. (b) 한국어 skew도 표본 1–3개 기준이므로 "경향"으로만 표현하고 단정하지 않는다.

### 3.4 UI 스케치

버튼은 각 mini-card 하단(`mini-link` 옆)에 `리뷰 근거 보기 ▾`. 클릭 시 카드 아래로 확장.

```
┌ mini-card ────────────────────────────────────┐
│ ① Ichiran Shibuya   ⭐4.3 (5,234)  💴¥¥         │
│ [카카오맵/Google Maps 열기 →]  [리뷰 근거 보기 ▾] │
├── 펼침 (온디맨드 1콜) ──────────────────────────┤
│ ⚠️ 평균 4.3이지만 표시된 리뷰 5개 중 2개가 ≤2점  │
│ ⚑ 한국어 리뷰 2개 · 평균 2.5 (표본 기준 낮은 편) │
│ ─────────────────────────────────────────────  │
│ ★5 田中 · 2주 전 · 🇯🇵                          │
│   "行列は速い。<mark>現金</mark>のみ対応"        │
│ ★2 김민수 · 1개월 전 · 🇰🇷 한국어               │
│   "맛은 되는데 <mark>영어</mark> 메뉴가 없어서…" │
│ ★5 Lee · 3주 전 · 🇰🇷 한국어(번역)              │
│   "웨이팅 길지만 회전 빠름" [원문 보기]          │
│ … (최대 5개)                                     │
│ ⓘ 구글 리뷰는 장소당 최대 5개, 구글이 선별한     │
│   표본이라 전체를 대표하지 않습니다.             │
└────────────────────────────────────────────────┘
```

- 양극화/한국어 신호는 리뷰 목록 **위**에 배너로.
- 조건 키워드는 `<mark>`로 인라인 하이라이트.
- 한국어 국기/뱃지로 언어 구분. 번역된 리뷰는 `(번역)` + `[원문 보기]` 토글.
- 하단 표본 한계 고지 **필수 상시 노출**.
- 로딩 중: `리뷰 가져오는 중…`. 예산 소진 시: 에러 메시지 배너(§3.6).

### 3.5 서버 API 계약 (신규 엔드포인트)

**요청**: `GET /api/reviews?session={sessionId}&placeId={googlePlaceId}`

- `placeId`는 provider=google 결과의 `place.id` (Google place_id). Kakao 결과는 place.id가 Google id가 아니므로 **모듈 2는 provider=google 결과에서만 버튼 노출**.
- 세션 검증: `session.lastResponse.places`에 해당 placeId가 있어야 함(임의 placeId로 과금 유도 방지).

**응답 200 (성공)**:

```json
{
  "placeId": "ChIJ....",
  "name": "Ichiran Shibuya",
  "rating": 4.3,
  "reviewCount": 5234,
  "reviews": [
    {
      "author": "田中",
      "rating": 5,
      "text": "行列は速い。現金のみ対応",
      "translatedText": null,
      "time": "2주 전",
      "language": "ja",
      "originalLanguage": "ja",
      "translated": false
    },
    {
      "author": "이민수",
      "rating": 2,
      "text": "맛은 되는데 영어 메뉴가 없어서 불편",
      "translatedText": null,
      "time": "1개월 전",
      "language": "ko",
      "originalLanguage": "ko",
      "translated": false
    }
  ],
  "signals": {
    "polarization": { "triggered": true, "aggregateRating": 4.3, "lowCount": 2, "sampleSize": 5 },
    "korean": { "count": 2, "sampleAvg": 2.5, "skewsLow": true },
    "keywordHits": [
      { "keyword": "現金", "reviewIndex": 0 },
      { "keyword": "영어", "reviewIndex": 1 }
    ]
  },
  "meta": { "apiCalls": 1, "cacheHits": 0, "fromCache": false, "budget": { "detailsCalls": 12, "detailsCap": 60, "...": "budgetMetaFor()" } }
}
```

**응답 200 (예산 소진)** — `server.mjs`의 기존 details 예산 패턴 재사용:

```json
{ "error": true, "message": "오늘 리뷰 조회 예산을 다 썼어요 (60/60콜). 내일 다시 시도해주세요.", "meta": { "budget": { "...": "..." } } }
```

**응답 400**: `{ "error": "이 검색 결과에 없는 장소예요." }` (placeId가 세션 결과에 없음) / `{ "error": "리뷰 근거는 해외(Google) 검색에서만 가능해요." }`.

**서버 구현 요점** (`app/server.mjs`에 `handleReviews` 추가, 라우팅은 `handleGuideStatus` 옆):

```
async function handleReviews(req, res, url):
    placeId = url.searchParams.get('placeId'); sessionId = url.searchParams.get('session')
    session = sessions.get(sessionId)
    if !session or !session.lastResponse or provider != 'google': 400
    place = session.lastResponse.places.find(p => p.id == placeId)
    if !place: 400 "이 검색 결과에 없는 장소"

    budget = await loadBudget()
    # 캐시 히트는 예산에서 제외되므로, 캐시 여부는 getPlaceDetails가 반환하는 fromCache로 판정
    if budget.detailsCalls + 1 > GOOGLE_DAILY_DETAILS_CAP:
        # 단, 캐시된 placeId면 통과시켜도 실제 콜 0 — details를 먼저 시도해 fromCache면 예산 미차감
        ... (아래 순서로: details 호출 → fromCache면 예산 미차감, 아니면 차감)

    details = await getPlaceDetails(placeId,
        'name,rating,user_ratings_total,reviews', { })   # Atmosphere(reviews) 포함
    if !details.fromCache: budget = await addBudgetUsage('detailsCalls', 1)
    signals = deriveReviewSignals(details.reviews, details.rating)
    sendJson(200, { placeId, name, rating, reviewCount, reviews, signals, meta })
```

**예산 상호작용**: 기존 `GOOGLE_DAILY_DETAILS_CAP`(기본 60)을 **가이드 생성과 공유**한다. 온디맨드 리뷰가 가이드 예산을 잠식하므로, 프론트는 `meta.budget`을 받아 기존 배지(`updateBudgetBadge`)에 반영. 같은 placeId 재클릭은 `getPlaceDetails` 캐시(TTL `GOOGLE_DETAILS`)로 콜 0 → 예산 미차감.

### 3.5.1 필요한 기존 코드 확장

`scripts/google-places.js` `getPlaceDetails()`의 리뷰 매핑(line 181–189)이 현재 `original_language`/`translated`를 버린다. 언어 분리·원문 토글을 위해 확장:

```diff
  response_obj.reviews = result.reviews.map(r => ({
    author: r.author_name,
    rating: r.rating,
    text: r.text,
    time: r.relative_time_description,
-   language: r.language
+   language: r.language,
+   originalLanguage: r.original_language ?? r.language ?? null,
+   translated: r.translated ?? false
  }));
```

(레거시 API가 `language=ko` 요청 시 번역본을 주면 `text`=번역, `original_language`=원어. 원문이 필요하면 추후 `reviews_no_translations=true` 옵션 검토 — 현재 범위 밖, `translated` 플래그로 UI 토글만 지원.)

### 3.6 정직성 규칙

- **표본 한계 상시 고지**: "최대 5개, 구글 선별, 전체 대표 아님" 문구를 펼침마다 노출.
- **비율 금지**: "표시된 5개 중 2개가 ≤2점" ✅ / "1점 비율 40%" ❌.
- **한국어 skew는 경향으로만**: "표본 기준 낮은 편" ✅ / "한국인에게 불친절함" ❌ (단정 금지).
- **키워드 하이라이트는 존재 표시일 뿐**: `현금` 하이라이트 = "이 리뷰가 현금을 언급함"이지 "현금만 받음" 단정이 아님.
- 예산 소진 시 조용히 실패하지 않고 명시적 메시지.

### 3.7 구현 난이도 / 순서

**난이도: 중–상.** 신규 엔드포인트 + 예산 가드 + 리뷰 매핑 확장 + 프론트 펼침 UI/신호 렌더.
**순서: 3순위.** 실제 과금(details Atmosphere)을 유발하므로 예산 가드와 캐시 검증을 신중히. 모듈 1·3 이후.

---

## 4. 모듈 3 — 카드별 조건-증거 매핑

### 4.1 목적 (한 줄)

전역 `conditions`를 장소 단위로 확장해, 각 카드에 조건별 `{status, evidence, source}`를 붙여 "이 조건이 이 장소에서 어떻게 확인됐는지"를 증거와 함께 보여준다.

### 4.2 현재 계약과 변경 방향

- **현재**: `translator` → `conditions:[{label, searchable, reason?}]` (전역). 답변 합성 → `answer.conditions:[{label, status, note}]` (전역) + `answer.placeNotes:[{placeId, note}]` (자유 텍스트).
- **변경**: 조건에 안정적 `id`를 부여하고, 답변 합성이 `answer.placeEvidence:[{placeId, items:[{conditionId, status, evidence, source}]}]`를 추가 생성. **Place 스키마(run-search.js 파이프라인)는 건드리지 않는다** — placeNotes와 동일하게 answer에 얹고 프론트가 placeId로 병합.

### 4.3 코드 vs LLM 분담 (핵심 설계)

| 조건 유형 | 계산 주체 | source | status 판정 규칙 |
|-----------|-----------|--------|------------------|
| 거리 (radius `distance`, point_travel `travelDistance`, route `distanceFromStart`) | **코드 (결정론적)** | `api` | 임계 이내면 `met`, 초과면 `unmet`. 값이 evidence |
| 영업 (`openNow`) | **코드** | `api` | `openNow===true`→`met`, `false`→`unmet`, `null`→`unknown` |
| 평점 임계 ("평점 4.0 이상") | **코드** | `api` | `rating>=임계`→`met`, 미달→`unmet`, null→`unknown` |
| 가격대 ("저렴한") | **코드** (priceLevel 있을 때) | `api` | priceLevel enum 매핑 |
| 주관/맥락 ("속이 편한", "혼밥 적합", "조용한", "현지인 맛집") | **LLM** | `review` 또는 `inference` | 리뷰 근거 있으면 `review`+`likely/met`, 없으면 `inference`+`unknown/likely` |
| 결제수단/주차 등 API 미제공 | **LLM** (리뷰 있으면) | `review` 또는 `inference` | 리뷰 언급 있으면 `review`+`likely`, 없으면 `inference`+`unknown` |

**분담 원칙**: 코드가 결정론적으로 계산할 수 있는 것(거리/openNow/rating/priceLevel)은 **코드가 계산하고 LLM 결과를 덮어쓴다(override)**. LLM은 주관 조건과 리뷰 해석만 담당.

### 4.4 파생 계산 의사코드 (서버)

답변 합성 후, 코드가 결정론적 조건을 계산해 LLM 출력에 병합·정정한다.

```
function buildPlaceEvidence(places, conditions, answerFromLLM):
    result = []
    for p in places.slice(0,10):
        items = []
        for c in conditions:                      # c.id 필요 (§4.6)
            det = deterministicEvidence(c, p, searchParams)   # 코드가 계산 가능하면 반환, 아니면 null
            if det != null:
                items.push({ conditionId: c.id, ...det })     # source: "api" — LLM 결과보다 우선
            else:
                llm = answerFromLLM.placeEvidence?.find(pe=>pe.placeId==p.id)?.items?.find(i=>i.conditionId==c.id)
                if llm:
                    items.push(sanitizeLlmEvidence(llm, p, detailsRawAvailable))
        result.push({ placeId: p.id, items })
    return result

function deterministicEvidence(c, p, sp):
    if c.kind == 'distance':
        d = p.travelDistance ?? p.distanceFromStart ?? p.distance
        if d == null: return { status:'unknown', evidence:'거리 정보 없음', source:'api' }
        thr = sp.radius or c.threshold
        return { status: d<=thr?'met':'unmet',
                 evidence: (p.travelDistance? '실거리 ':'')+formatDistance(d), source:'api' }
    if c.kind == 'openNow':
        if p.openNow==null: return { status:'unknown', evidence:'영업시간 미확인', source:'api' }
        return { status:p.openNow?'met':'unmet', evidence:p.openNow?'🟢 영업중':'🔴 영업종료', source:'api' }
    if c.kind == 'ratingMin':
        if p.rating==null: return {status:'unknown', evidence:'평점 없음', source:'api'}
        return { status:p.rating>=c.value?'met':'unmet', evidence:`⭐${p.rating}`, source:'api' }
    if c.kind == 'price':
        if p.priceLevel==null: return {status:'unknown', evidence:'가격대 미제공', source:'api'}
        return { status:'likely', evidence: priceLabel(p.priceLevel), source:'api' }
    return null   # 코드가 판정 불가 → LLM에 위임

function sanitizeLlmEvidence(llm, p, detailsRawAvailable):
    # 환각 방지 가드
    s = llm.source in ['review','inference'] ? llm.source : 'inference'
    st = llm.status in ['met','likely','unknown','unmet'] ? llm.status : 'unknown'
    # 리뷰 데이터가 이 턴에 없으면 source=review 주장 불가 → inference로 강등
    if s=='review' and not detailsRawAvailable: s='inference'
    # inference인데 met 주장 → likely로 강등 (추론만으로 확정 불가)
    if s=='inference' and st=='met': st='likely'
    return { conditionId: llm.conditionId, status: st, evidence: clip(llm.evidence,60), source: s }
```

> **중요**: 검색 턴(`/api/search`)은 기본적으로 리뷰 보강을 하지 않는다(`forceNoEnrich`). 따라서 검색 직후 `detailsRawAvailable=false`이고, LLM의 주관 조건은 `inference`+`unknown/likely`까지만 나온다. 모듈 2로 리뷰를 불러오면 그 placeId의 조건을 `review` 근거로 승급할 수 있다(§4.7 인터페이스).

### 4.5 UI 스케치 (카드 내, `mini-context` 자리)

```
┌ mini-card ────────────────────────────────────┐
│ ① Ichiran Shibuya   ⭐4.3 (5,234)  💴¥¥         │
│  ✓ 시부야 도보권    도보 420m           (지도)  │
│  ✓ 지금 영업        🟢 영업중            (API)  │
│  ~ 혼밥 적합        "1인 카운터석" 리뷰  (리뷰) │
│  ? 현금 결제        확인 불가            (추정) │
└────────────────────────────────────────────────┘
```

- status 글리프: `✓`=met, `~`=likely, `?`=unknown, `✗`=unmet. (기존 `CONDITION_STATUS_LABELS` 재사용, 카드용 축약.)
- source 태그: `(지도)`/`(API)`=api, `(리뷰)`=review, `(추정)`=inference. 색: api=회색, review=파랑, inference=옅은 회색.
- evidence는 60자 클립. review evidence는 리뷰 원문 인용부호로.
- 조건이 많으면 met/unmet 우선 상위 4개만, 나머지는 "+N개 조건 보기".

### 4.6 API 계약 변경 (diff)

**(1) translator 조건에 `id` + `kind` 부여** (`app/server.mjs` `SYSTEM_PROMPT`):

```diff
  "conditions": [
-   { "label": "조건 설명", "searchable": true },
+   { "id": "walk-dist", "kind": "distance", "label": "시부야 도보권", "searchable": true, "threshold": 800 },
+   { "id": "open-now", "kind": "openNow", "label": "지금 영업", "searchable": true },
+   { "id": "solo", "kind": "subjective", "label": "혼밥 적합", "searchable": false, "reason": "분위기는 API 미제공" }
  ]
```
`kind` enum: `distance | openNow | ratingMin | price | subjective | unsupported`. `id`는 kebab-case 유니크. 코드가 판정하는 `kind`(distance/openNow/ratingMin/price)면 `searchable` 무관하게 결정론 계산 대상.

**(2) 답변 합성 프롬프트에 placeEvidence 생성 요청** (`ANSWER_SYSTEM_PROMPT`):

```diff
  {
    "summary": "...",
    "conditions": [{"label":"...","status":"...","note":"..."}],
+   "placeEvidence": [
+     { "placeId": "<입력 place id 그대로>", "items": [
+       { "conditionId": "solo", "status": "likely", "evidence": "리뷰에 1인 카운터석 언급", "source": "review" }
+     ]}
+   ],
    "placeNotes": [...],
    ...
  }
```
프롬프트 규칙 추가:
- `conditionId`는 입력 조건의 `id`만 사용(지어내기 금지).
- `distance/openNow/ratingMin/price` kind 조건은 **placeEvidence에 넣지 마라 — 코드가 계산한다.** subjective/unsupported만 생성.
- 리뷰 데이터가 제공되지 않았으면 `source:"review"` 금지, `inference`만. `inference`로 `met` 금지.
- `evidence`는 제공된 리뷰/필드에 실제 있는 내용만. 없으면 `status:"unknown"`, `evidence:"확인 불가"`.

**(3) 서버가 결정론 계산으로 병합·정정** (`handleSearch`/`handleRefine`에서 `synthesizeAnswer` 후):

```diff
  const answer = await synthesizeAnswer({...});
+ answer.placeEvidence = buildPlaceEvidence(response.places, conditions, answer);   // §4.4, 코드가 api 조건 override
  session.lastConditions = conditions;   // id/kind 포함해 저장 (refine에서 재사용)
```

**(4) 프론트 병합** (`app/public/app.js` `buildAssistantTurnHtml`):

```diff
  const noteMap = new Map(((answer && answer.placeNotes)||[]).map(n=>[n.placeId,n.note]));
+ const evidenceMap = new Map(((answer && answer.placeEvidence)||[]).map(pe=>[pe.placeId, pe.items]));
  const cards = places.map((p,i)=>renderMiniCardHtml(p, i+1, noteMap.get(p.id), evidenceMap.get(p.id), conditions, providerLabel));
```
`renderMiniCardHtml`에 조건-증거 렌더 블록 추가(§4.5).

### 4.7 모듈 4(앵커/경로 기하)와의 인터페이스 — 참고만

거리 조건(`kind:"distance"`)의 evidence는 `deterministicEvidence()`가 **place에 이미 채워진 필드**만 읽는다:
- radius: `place.distance` (Kakao/geocode 중심 기준)
- point_travel: `place.travelDistance` (Distance Matrix 결과)
- route: `place.distanceFromStart` (폴리라인 샘플 라벨 기준)

**앵커/경로 기하 모듈이 이 필드들을 채우거나 재계산한다.** 모듈 3은 그 값을 **포맷·판정만** 하고 기하 계산은 하지 않는다. 인터페이스는 "Place의 distance/travelDistance/distanceFromStart 필드" 하나뿐 — 모듈 4가 값을 바꾸면 모듈 3의 evidence 문자열이 자동으로 따라간다. 두 모듈은 필드 계약으로만 연결되고 코드를 공유하지 않는다.

또한 모듈 2로 리뷰를 불러온 뒤, 프론트는 해당 placeId의 subjective 조건 evidence를 `/api/reviews`의 `keywordHits`/리뷰 텍스트로 클라이언트에서 `review` 근거로 승급 표시할 수 있다(선택적 향상 — 서버 재합성 없이 UI에서만).

### 4.8 정직성 규칙

- **코드 override 최우선**: api 계산이 가능한 조건은 LLM이 뭐라 하든 코드 값이 이긴다.
- **리뷰 없이 review 주장 금지**: `detailsRawAvailable=false`면 `review`→`inference` 강등.
- **inference로 met 금지**: 추론만으로 확정(`met`) 불가 → `likely` 상한.
- **conditionId 화이트리스트**: 입력 조건 id에 없는 것은 버린다(placeNotes와 동일 정책).
- unknown을 숨기지 않는다 — "확인 불가 (추정)"으로 명시.

### 4.9 구현 난이도 / 순서

**난이도: 중.** translator/answer 프롬프트 수정 + 서버 결정론 병합 함수 + 프론트 렌더. 신규 엔드포인트/비용 없음.
**순서: 2순위.** 모듈 1의 priceLevel/rating을 evidence 계산에 재사용하므로 모듈 1 다음. 모듈 2(리뷰 승급)는 이 계약 위에 얹힌다.

---

## 5. 구현 순서 요약 및 팀 리드 보고

### 5.1 권장 순서

1. **모듈 1 (분포 스트립)** — fieldMask에 `priceLevel` 추가(무료) + 클라이언트 분포 렌더. 신규 비용 0, 즉효.
2. **모듈 3 (조건-증거 매핑)** — 조건 `id`/`kind` 도입 + 코드 결정론 계산 + LLM 환각 가드. 모듈 1 필드 재사용.
3. **모듈 2 (리뷰 온디맨드)** — 신규 `/api/reviews` + details 예산 공유 + 이상치 신호. 실제 과금 유발이라 마지막.

### 5.2 팀 리드 보고 핵심

- **SKU 검증 결과**: 현재 `textSearch`/`searchAlongRoute`의 fieldMask는 `rating`·`userRatingCount`·`currentOpeningHours`(모두 Enterprise 티어) 때문에 **실제로 Enterprise SKU($35/1,000)로 과금**된다. `google-places.js:692–696`의 "Pro-tier … safe to keep" 주석과 `server.mjs`의 Pro 전제는 **틀렸다** — 정정 필요. Enterprise 월 무료 한도는 1,000콜뿐(Pro는 5,000)이라 150/일 캡(≈4,500/월) 운영이면 무료 한도를 넘는다.
- **priceLevel은 공짜**: 이미 Enterprise라 `places.priceLevel` 추가는 티어 변동 없음($0). 모듈 1이 가격 분포를 무료로 확보. `priceRange`/`reviews`/`editorialSummary`는 Enterprise+Atmosphere($40)라 검색 fieldMask에 넣지 말 것.
- **모듈별 비용**: 모듈 1 = $0(추가), 모듈 3 = $0(추가), 모듈 2 = details Atmosphere 콜당 ~$0.017–0.025(가이드 예산 `GOOGLE_DAILY_DETAILS_CAP` 공유, 캐시 재클릭 무료).
- **Place 스키마 불변**: 모듈 1은 place에 `priceLevel` 1필드만 추가, 모듈 2·3은 `answer`에 얹거나 신규 엔드포인트 — run-search.js 파이프라인/Place 계약은 유지.
