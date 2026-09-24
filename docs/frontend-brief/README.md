# 지도 에이전트 리디자인 — 프론트엔드 발주서

> 작성 2026-09-24 · 백엔드 세션(Claude Code) → 프론트엔드 리디자인 세션
> 이 문서와 같은 폴더의 `fixtures/`(실제 응답 샘플), `assets/`(캐릭터 시안)만 읽고 화면 설계를 시작할 수 있게 썼다.

> **변경 (2026-09-24 오후, 하린 결정 반영)** — 먼저 읽을 것
> 1. 단계 알림 통로는 **백엔드가 정하고 먼저 구현**한다. 리디자인 세션은 받아서 화면에 연결한다.
> 2. 캐릭터 배역은 **지금 시스템의 실제 단계 기준**이다. 기획이·여행이는 뺀다(5절).
> 3. 계획에 없는 기능(여행 코스, 베스트 픽, 저장)은 화면·백엔드 모두 만들지 않는다.
> 4. 이벤트 이름 변경: `agent.status {agent}` → **`stage.status {stage}`**. 백엔드는 시스템 단계 이름만 보내고, 캐릭터 연결은 화면 쪽 표(5절)가 정한다.
> 5. 단순 판단 단계에 판단 전용 초고속 모델(Jev)을 쓸 수 있는지 백엔드가 탐색 중이다(`docs/model-exploration/README.md`). 확정 전까지 화면은 지금 측정값(느린 쪽) 기준으로 설계한다. 어느 쪽이든 이벤트 계약은 같고, `understand` 단계가 짧아질 수 있을 뿐이다.
>
> **변경 (2026-09-24 저녁, 백엔드 0단계 완료)**
> 6. **단계 이벤트가 실제로 동작한다** (백엔드 커밋 `38562ff`). `POST /api/turn` → `GET /api/turn/{id}/events`. 실제 흐름은 `npm run app` 후 `http://localhost:8787/dev/turns`(백엔드 개발용 확인 화면, 리디자인 대상 아님)에서 볼 수 있다. 실제 녹화본은 `fixtures/turn-events.recorded.json`이다.
> 7. 4-2절에 실제 동작 규칙을 더했다. 되묻기에 답하는 법(`replyTo`), 새 질문이 이전 질문을 취소하는 규칙, 좁히기일 때의 `understood.filter`, 단계가 `skipped`로 오는 경우를 적었다.
> 8. 측정 시간을 새로 쟀다(2절). 장소가 뜨는 시점이 44초에서 6~10초로 앞당겨졌다. 가장 늦는 것은 추천(13~75초)이다.
> 9. 독립 코드 리뷰를 반영했다(백엔드 커밋 `7e4ca0f`). 요청에 `clarifyOption`이 생겼고, 📍 버튼은 출발지를 되물을 때만 온다. 끝난 턴은 `settled`로 구분하고, 끝난 스트림에 다시 붙으면 204가 온다. 요청은 JSON만 받는다(4-2).
>
> **변경 (2026-09-24 밤, 백엔드 4-3 항목 완료)** — 커밋 `9f7e6a6`
> 10. **사진은 대리 주소로 온다.** `photoUrl`이 `/api/photo?ref=…&w=…`(같은 서버 주소)로 바뀌었다. `<img src>`에 그대로 쓴다. 구글 키는 이제 브라우저로 가지 않는다. 사진도 하루 한도가 있다(`budget.photoCalls`/`photoCap`, 기본 100). 한도를 넘으면 429가 오니 자리 표시로 바꾼다(3-3).
> 11. **가이드 진행과 결과를 받는 창구가 생겼다.** `POST /api/guide {confirm:true}` 응답에 `events` 주소가 오고, 턴과 같은 봉투로 "리뷰 모으는 중 n/10 → 가이드 작성 → 가이드 JSON"이 흘러온다(4-2-1). 실제 녹화본은 `fixtures/guide-events.recorded.json`이다.
> 12. **에코가 지도 좌표를 가져온다.** `echo`가 두 번 올 수 있다. 두 번째에는 `anchor {lat, lng, name, source}`가 채워져 있다. 지도는 이 좌표로 먼저 옮긴다(4-2 지도 이동 규칙).
> 13. **백엔드가 응답을 검증해서 보낸다.** `places.response.meta.validation`에 검증 결과가 붙는다. 화면 자가 점검 보고 창구 `POST /api/client-report`도 열렸다(7절).
> 14. **결과 조정 칩(`answer.suggestions`)을 고쳤다.** 사용자 말투이고 이 앱이 실제로 실행할 수 있는 문장만 온다. 빈 배열일 수도 있다(3-2).
> 15. **새 화면 배포 연결.** `web/dist`(빌드 결과)가 생기면 서버가 `/`에서 새 화면을 내보낸다. 화면 안 경로(예: `/places/1`)는 새 화면의 `index.html`로 돌려준다. 예전 화면은 `/legacy/`로 옮겼다. 개발 중에는 새 화면 개발 서버가 `/api`를 8787로 넘기면 된다. 없는 `/api/…` 주소는 화면이 아니라 404 JSON으로 답한다.
> 16. **독립 리뷰 반영** (커밋 `1543227`): 이어지는 질문에서는 "내 위치" 좌표를 보내지 않는다(지도가 튀지 않게). 가이드 새 탭 페이지만 실패하면 `error {stage: "guide.page"}`로 따로 알린다. 점검 보고는 분당 60건까지 받는다(넘으면 429). 사진 너비는 400·800 두 가지다.

---

## 0. 발주 요약 (한 장)

**무엇을 만드나**: 대화형 지도 검색 앱(`npm run app`)의 프론트엔드 리디자인.

**꼭 전해야 할 경험 3가지**

1. **말로 물으면 알아듣는다.** 무엇을 이해했는지, 어떤 조건은 확인했고 어떤 조건은 확인할 수 없는지를 보여준다.
2. **기다리는 동안 에이전트 캐릭터가 일한다.** 한 번 물으면 20초~1분 넘게 걸린다. 먼저 도착한 것부터 보여주고, 지금 어떤 캐릭터가 무슨 일을 하는지 보여줘 기다림을 덜 지루하게 만든다.
3. **묻지 않은 것까지 챙긴다.** 추천이가 "이렇게도 물어볼 수 있어요" 칩을 띄운다. 지도앱 필터에 익숙한 사람은 "가는 길에 있는 맛집", "5살 아이랑 부부가 쉬기 좋은 카페" 같은 질문을 떠올리지 못하므로, 눌러서 바로 보낼 수 있는 문장으로 보여준다.

**작업 경계**

| 구분 | 담당 | 파일 |
|---|---|---|
| 프론트엔드 | 리디자인 세션 | `web/` (새 화면). 예전 화면 `app/public/`은 `/legacy/`에 남는다 |
| 백엔드 | 백엔드 세션 | `app/server.mjs`, `scripts/`, `.claude/` |

계약(4절)은 백엔드가 정한다. 바꾸고 싶으면 백엔드 파일을 직접 고치지 말고 요청으로 남긴다.

**지금 상태**: 단계 이벤트가 구현됐다(4-2). 지금 화면(`app/public`)이 쓰는 예전 방식 `POST /api/search`(끝까지 돈 뒤 한 번에 응답)도 그대로 남아 있다. 프론트는 **목(mock, 가짜 서버)**으로 먼저 만들어도 되고 실제 서버에 바로 붙여도 된다. 목에는 실제 녹화본 `fixtures/turn-events.recorded.json`(질문 흐름)과 `fixtures/guide-events.recorded.json`(가이드 흐름)을 쓰는 것을 권한다.

**기대 산출물 순서**: ① 화면 설계안(와이어프레임·시안) → 하린 확인 → ② 목 데이터로 동작하는 화면 → ③ 백엔드 이벤트 연결.

**반드시 지킬 규칙** (자세한 내용은 8절)
- 확인 못 한 조건을 숨기지 않는다.
- 장소 링크를 반드시 단다.
- 경로선은 백엔드가 준 좌표 그대로 그린다.
- 유료 작업은 비용을 먼저 보여주고 확인을 받는다.
- 캐릭터 문구는 실제 기능과 맞춘다.
- 브라우저 확인은 Aside CLI로 한다.

---

## 1. 제품 맥락

- **한 줄**: 사람이 사람에게 길을 묻듯, 지도에 말로 묻는 앱. "노가리 까기 좋은 곳", "강남에서 판교 가는 길에 속 편한 점심" 같은 질문을 처리한다.
- **넘어야 할 벽**: 지도앱은 "지역 + 카테고리" 필터로만 찾게 길들였다.
  - 경로 위 검색은 오일나우("가는 길에 있는 주유소")가 증명한 개념이지만, 쓸 앱이 없어 사람들이 낯설어한다.
  - "30대 부부가 5~6세 아이를 데리고 갈 카페" 같은 기준은 지도앱에 필터가 없어 떠올리기조차 어렵다.
  - 그래서 화면이 **질문하는 방법을 보여줘야** 한다. 추천 칩, 첫 화면 예시, 기다리는 동안 보여주는 팁이 그 역할을 한다.
- **쓰임새**:
  - 국내 검색: 카카오 API, 무료. 평점·리뷰·영업시간은 없다.
  - 해외 여행 검색: 구글 API, 유료이고 하루 예산이 있다. 평점·영업 여부·가격대·사진이 있다.
  - 지금 첫 화면 예시는 일본 여행 위주다.

---

## 2. 질문 한 번의 흐름과 대기 시간

```
사용자 전송
 ├─ [즉시] 들은 것 되짚기(에코) + 지도 먼저 이동            echo       ← 지도까
 ├─ [병렬] 추천: 놓친 질문 찾기 (sonnet) ───────────┐     recommend  ← 추천이
 ├─ 이해: 무엇을 찾는지 → 검색 계획                  │     understand ← 통역사 (전용)
 │   (단순 판단 모델은 탐색 중, 나머지 sonnet)        │
 ├─ 검색: 지도 API 호출·정리 (코드)                   │     search     ← 찾이
 │   └ 경로·실거리 검색이면 길 계산                   │     route      ← 지도까
 ├─ 확인: 조건 판정 + 답변 작성 (sonnet)              │     verify     ← 체크이
 │                    추천 결과는 아무 때나 도착 ◀────┘
 └─ 완료
 (선택·유료) 가이드: 리뷰 수집 → 가이드 작성 (3~4분)   guide.collect → guide.write ← 기록이
 (선택·유료) 장소별 리뷰 근거 보기                       reviews    ← 발견이
```

**측정한 시간** (2026-09-24 저녁, 백엔드 0단계 후 실측 8턴, 하린 맥). 시간은 턴 시작부터 잰 것이다.

| 단계 | 누가 | 걸린 시간 |
|---|---|---|
| 에코 | 코드 | 즉시(0초). 지도 선이동 좌표(두 번째 `echo`)는 0.01~0.13초 (9/24 밤 실측) |
| 되묻기 (위치 없을 때) | 판단 칸 (sonnet) | 약 6초 |
| 이해 | sonnet | 6~10초 |
| 장소 (`places`) | `run-search.js` | 이해 직후 0.2~1초 (캐시에 없는 경로 검색은 수 초 더) |
| 답변 | sonnet | 17~52초 (답변 단계만 10~43초) |
| 추천 | Recommender (sonnet) | 13~75초. 가장 늦게 끝나는 단계이고, `turn.done`은 이것을 기다린다 |
| 가이드 | 리뷰 수집 + sonnet | 리뷰 수집 10곳 2.6초 → 작성 177~218초 → 새 탭 페이지 1~3초. 전체 3~3.7분 (9/24 밤 실측 3회) |

0단계 전에는 모든 것이 44초 뒤 한 번에 떴다(한 번은 60초를 넘겨 실패).

**모델 정책** (하린 결정): 판단은 sonnet이 한다. haiku 수준 모델은 쓰지 않는다. 판단 전용 초고속 모델 Jev는 실측에서 부분 통과했다. 위치·검색 방식·업종 판단에만 쓸지는 하린이 정한다. 맥 안에서 도는 복제판(openjev)은 실측에서 탈락했다(위치 헛경보가 많고 1.75초 이상 걸림). 쓰게 되면 되묻기가 약 6초에서 0.3초로 빨라지고, 계약은 그대로다. 체감 대기를 줄이는 것은 여전히 이 리디자인의 핵심 과제다.

---

## 3. 화면 구성 요소 목록

표기: ✅ 지금 앱에 있음 · 🆕 새로 필요 · 🔧 고쳐서 이어받음

### 3-1. 전역

| 요소 | 하는 일 | 데이터 | 상태 |
|---|---|---|---|
| 상단 바 | 브랜드, 지금 무엇을 하는지 한 줄 | `stage.status` 이벤트 | 🔧 지금은 전략 이름만 표시 |
| 구글 예산 배지 | 오늘 쓴 유료 호출 수 / 한도 (검색 30, 리뷰 60) | `meta.budget` | ✅ |
| 캐릭터 무대 | 이번 질문에서 일하는 캐릭터와 상태 (5절 연결 표) | `stage.status` | 🆕 |
| 모바일 화면 전환 | 대화 ↔ 지도 (폭 860px 이하) | — | ✅ |

### 3-2. 대화 영역

| 요소 | 하는 일 | 데이터 | 상태 |
|---|---|---|---|
| 입력창 | 질문 입력. 작업 중에도 열어둘지는 결정 필요(10절) | — | ✅ |
| 첫 화면 카드 | 예시 질문 칩. 7가지 질문 방식(경로·실거리·시간·상황 등)을 하나씩 보여주는 예시로 재구성 권장. **예시에는 위치를 넣는다**: 위치 없는 예시(지금의 "돈키 털고 갈만한 근처 디저트 카페")는 이제 되묻기로 끝난다 | 정적 | 🔧 지금은 일본 여행 예시 4개 |
| 사용자 말풍선 | 보낸 질문 | — | ✅ |
| 에코 칩 | 전송 즉시 "들은 것"을 보여줌 (📍광교 ☕카페 👶아이) | `echo.chips` | 🆕 |
| 이해 카드 | "이렇게 이해했어요": 찾는 방식(반경/경로/실거리), 기준점, 조건 목록(검색에 반영 ✓ / 확인 불가 ?) | `understood` | 🆕 지금은 상단 바에 전략만 보임 |
| 되묻기 카드 | 위치를 모를 때 등. 질문과 선택지(📍지금 내 위치 / 직접 입력) | `understood.action = "clarify"` | 🆕 |
| 답변 카드 | 요약, 조건 배지(충족/부분/확인 필요/불충족), 한계 안내, 결과 조정 칩 | `answer` | ✅ |
| 추천 카드 (추천이) | "이렇게도 물어볼 수 있어요" 칩 0~3개. 칩마다 짧은 이유, 확인 가능 여부, 유료 표시. 늦게 도착할 수 있음 | `recommendations` | 🆕 |
| 결과 목록 | 장소 카드 묶음, 정렬 전환 | `places` | ✅ |
| 이전 질문 결과 흐리게 | 새 질문을 보내면 이전 결과를 흐리게 처리 | — | ✅ |
| 오류 카드 | 단계별 실패 안내 + 다시 시도 | `error` | 🔧 지금은 문장 하나 |

**칩을 누르면 그 문장이 그대로 사용자 메시지로 전송된다.** 지금 구조(`app/public/app.js` 1463~1465행)를 유지한다. 그래서 칩 문장은 사용자 목소리여야 한다. 답변 칩(`answer.suggestions`)에 질문형("~볼까요?")이나 조언형("직접 문의해 보세요")이 섞여 나오던 문제는 백엔드가 고쳤다(변경 14). 이제 "500m 안쪽만 보여줘", "망원동 북카페로 다시 찾아줘"처럼 눌러서 보내면 실제로 실행되는 문장만 온다. 좁히기 칩은 거리("300m 안쪽만"), 이름("이름에 키즈 들어간 곳만"), 업종 한 단어("베이커리만") 세 가지 모양뿐이고, 결과가 실제로 줄어들 때만 온다. 리뷰·주차·예약처럼 말 한마디로 실행할 수 없는 조건은 칩으로 오지 않는다. 추천 칩(`recommendations[].query`)도 사용자 목소리로 보장된다.

### 3-3. 장소 카드

| 항목 | 데이터 필드 | 비고 |
|---|---|---|
| 순번·이름·카테고리 | `displayName`, `categoryName`, `categoryCode` | 카테고리별 색 |
| 거리 | `distance` (반경 검색) / `travelDistance`·`travelDuration`·`travelMode` (실거리) / `distanceFromStart`·`routeSegment` (경로) | 검색 방식마다 다른 숫자를 보여줌 |
| 평점·리뷰 수 | `rating`, `reviewCount` | 구글만. 평점 분포 막대 ✅, 일본은 평점 해석 보정 ✅ |
| 영업 여부 | `openNow` | 구글만. `null`이면 "확인 안 됨"이지 "닫음"이 아님 |
| 가격대 | `priceLevel` | 구글만 ✅ |
| 사진 | `photoUrl` | 구글만(가이드 보강 뒤). 백엔드 대리 주소 `/api/photo?ref=…&w=…`로 온다. 없으면 `null`. 하루 한도를 넘으면 이미지 요청이 429로 끝나므로 자리 표시로 바꾼다 |
| 한줄 메모 | `answer.placeNotes[]` | 있는 곳만 |
| 조건별 근거 배지 | `answer.placeEvidence[].items[]` | 출처 태그(API/리뷰/추정) ✅ |
| 지도 링크 | `placeUrl` | **필수** (카카오맵/구글맵) |
| 리뷰 근거 보기 | `GET /api/reviews` | 구글만, 장소당 유료 1회 ✅ |

### 3-4. 지도

| 요소 | 데이터 | 상태 |
|---|---|---|
| 기준점 마커 | `searchParams.location` | ✅ |
| 도착지 마커 | `searchParams.destination` / `route.destination` | ✅ |
| 경로선 | `route.decodedPoints` (백엔드 좌표 그대로) | ✅ |
| 검색 반경 원 | `searchParams.radius` (반경 검색일 때) | ✅ |
| 결과 마커 | `places[].lat/lng`, 번호, 카테고리 색, 20m 이내 겹치면 묶음 | ✅ |
| 목록↔지도 선택 연동 | `places[].id` | ✅ |
| 경로 이탈 거리 | 장소에서 경로선까지 가장 가까운 점 | ✅ |
| 에코 단계 선이동 | 두 번째 `echo`의 `anchor` (좌표) | 🆕 화면 작업. 백엔드는 준비됨 |

**지도 배경 타일 주의** (2026-09-24 확인): 지금 앱의 배경 지도(CARTO `light_all`, 키 없이 호출)가 타일마다 "API KEY REQUIRED" 워터마크를 박아서 보낸다. CARTO가 키를 요구하기 시작한 것으로 보인다. 터미널용 결과 페이지(`templates/travel-planner.html`)는 OpenStreetMap 타일을 써서 해당 없다. 리디자인에서 타일 제공처를 정해야 한다(10절).

### 3-5. 가이드 (선택, 유료)

| 요소 | 데이터 | 상태 |
|---|---|---|
| 비용 확인 | `POST /api/guide {confirm:false}` → 장소 수 × $0.025 미리보기 | ✅ |
| 진행 표시 | 단계(리뷰 수집 n/10 → 작성 중) + 경과 시간 | 🔧 화면 작업. 백엔드는 준비됨: 가이드 스트림의 `stage.status`(4-2-1) 또는 status의 `stage`·`progress` |
| 가이드 보기 | 섹션·리뷰 근거(원문+번역)·팁·주의사항 | 🔧 화면 작업(앱 안 화면, 10절). 백엔드는 가이드 JSON을 스트림의 `guide` 이벤트와 status의 `guide`로 준다. 예전 방식의 별도 HTML 주소(`url`)도 계속 온다 |

가이드 데이터 양식은 `fixtures/guide-data.shibuya-ramen.json`의 `guide`(sections·tips·warnings)를 보면 된다. 정식 규칙은 `.claude/skills/map-search/references/guide-schema.md`에 있다.

---

## 4. 백엔드 계약

### 4-1. 지금 동작하는 API

| 요청 | 하는 일 | 샘플 |
|---|---|---|
| `POST /api/search {message, session?}` | 한 턴 전체를 끝까지 돌린 뒤 한 번에 응답. `action`: `search`(새 검색) · `refine`(직전 결과 좁히기, API 호출 0) · `error` | `fixtures/search-response.route.json`, `fixtures/search-response.kids.json`, `fixtures/search-response.timeout-error.json` |
| `POST /api/guide {session, confirm}` | `confirm:false`면 비용 미리보기, `true`면 작업 번호(`jobId`)와 진행 스트림 주소(`events`)를 받음 | `fixtures/guide-events.recorded.json`의 `guidePreview`·`guideStart` |
| `GET /api/guide/{jobId}/events` | 가이드 진행 스트림(SSE, 4-2-1) | `guideEvents` |
| `GET /api/guide/status?jobId=` | `running`(경과 초, `stage`: collect·write·page, `progress {done,total}`) / `done`(`url`, `guide`, `places`) / `error`(`error`, 그때까지의 `guide`·`places`) | `guideStatusAfterDone` |
| `GET /api/reviews?placeId=&session=` | 장소 리뷰 최대 5개 + 파생 신호(평점 양극화, 한국인 리뷰 경향, 키워드) | — |
| `GET /api/photo?ref=&w=` | 장소 사진(대리 주소). `photoUrl`에 이미 이 주소가 들어 있으니 화면이 직접 만들 일은 없음. 너비는 400·800 두 단계로 맞춘다(단계마다 따로 과금되므로 `srcset`은 이 둘만 쓴다). 서버가 내준 적 없는 사진은 404, 하루 한도 초과는 429 | — |
| `POST /api/client-report {turnId, page?, checks[{id, expected, actual, ok}], errors[]}` | 화면 자가 점검 결과 보고(7절). `{ok:true, stored}`. 분당 60건까지(넘으면 429) | — |

응답의 주요 구조 (`search`일 때):
- `plan`: 이해한 검색 계획
- `response`: 장소 목록 `places[]`, 기준점 `searchParams`, 경로 `route`(경로 검색일 때), `meta`(API 호출 수 등)
- `meta.answer`: 답변(`summary`, `conditions`, `placeNotes`, `placeEvidence`, `limitations`, `suggestions`)
- `meta.budget`: 구글 예산

전체 필드 정의는 `docs/pipeline-schema.md` 2절과 `scripts/types/place.js`에 있다.

### 4-2. 단계별 이벤트 (구현됨, 2026-09-24)

**SSE**(Server-Sent Events: 서버가 브라우저 쪽으로 진행 상황을 계속 흘려보내는 방식)를 쓴다.

1. `POST /api/turn {message, session?, clientLocation?, replyTo?, clarifyOption?}` → 즉시 `{turnId, session, events}`
   - 헤더 `Content-Type: application/json` 필수(아니면 415). 동시에 도는 질문이 많으면 429
   - `message`: 필수, 500자 이내
   - `clientLocation`: `{lat, lng}`(숫자). 사용자가 위치 권한을 허락했을 때만 보낸다. 발화에 위치가 없으면 이 좌표가 기준점("내 위치")이 된다. 좌표가 한국 밖이면 해외(구글) 검색으로 바뀌어 구글 하루 예산을 쓴다
   - `replyTo`: 되묻기 카드에서 답할 때, 그 되묻기 턴의 `turnId`
   - `clarifyOption`: 되묻기 카드에서 고른 선택지의 `type`(`geolocation` 또는 `input`)
2. `GET /api/turn/{turnId}/events` → 아래 이벤트가 순서대로 흘러온다. `EventSource`로 열면 `onmessage` 하나로 모두 받는다
   - 메시지 하나 = `id: <seq>` 한 줄 + `data: <이벤트 JSON>` 한 줄
   - 늦게 열어도 앞선 이벤트를 처음부터 다시 받는다. 끊겼다 다시 붙으면 `Last-Event-ID`(또는 `?after=<seq>`) 이후만 받는다
   - `turn.done`을 보낸 뒤 서버가 연결을 닫는다. 화면은 `turn.done`을 받으면 `source.close()`를 부른다. 안 닫아도 다시 붙으면 204가 와서 `EventSource`가 멈춘다
   - 연결 유지를 위해 15초마다 빈 주석(`: ping`)이 온다
   - 서버는 기본적으로 이 맥 안(`127.0.0.1`)에서만 받는다. 새 화면 개발 서버가 같은 맥에서 요청을 넘기는 것은 문제없다
3. `POST /api/turn/{turnId}/cancel` → 그 턴을 멈춘다(정지 버튼용)

모든 이벤트는 `{seq, t, type, data}` 형태다. `t`는 턴 시작부터 흐른 시간(밀리초)이다.

| type | data | 화면 반응 |
|---|---|---|
| `turn.accepted` | `{turnId, message}` | 말풍선 확정, 무대 켜기 |
| `echo` | `{chips[{kind,text}], anchor}`. `kind`: place·route·distance·time·companion·category·condition. 처음에는 `anchor: null`로 오고, 좌표를 찾으면 같은 칩에 `anchor {lat, lng, name, source}`를 채워 한 번 더 온다(아래 규칙) | 에코 칩, 지도 선이동 |
| `stage.status` | `{stage, status, message?, progress?{done,total}}` | 5절 연결 표로 캐릭터를 골라 상태 전환 |
| `understood` | `{action: search\|refine\|clarify, plan?, filter?, conditions[], clarify?}` (아래 규칙) | 이해 카드 또는 되묻기 카드 |
| `recommendations` | `{situation, recommendations[{lens,query,why,trigger,feasibility,cost}], skipReason}` | 추천 카드 (아무 때나 도착) |
| `places` | `{response}` (지금 `response`와 같은 모양, 장소마다 붙던 `_raw`는 뺌). `response.meta.validation`에 백엔드 검증 결과 | 지도 마커·경로선·목록 |
| `answer` | 지금 `meta.answer`와 같은 모양. `suggestions`는 사용자 말투의 실행 가능한 문장 0~3개 | 답변 카드, 카드별 근거 배지, 결과 조정 칩 |
| `budget` | 지금 `meta.budget`과 같은 모양 | 예산 배지 |
| `error` | `{stage, message, recoverable, fallback?}`. 답변 AI가 실패하면 `fallback: "template"`, 해석 AI가 실패해 규칙으로 대신하면 `fallback: "regex"` | 해당 칸만 오류 표시, 나머지는 계속 |
| `turn.done` | `{durationMs, awaiting?: "clarify", cancelled?: true, reason?: "superseded"\|"user", settled?: true}` | 무대 정리 |

- `stage` 값 (시스템 단계 이름): `understand` 질문 이해 · `search` 지도 검색 · `route` 길 계산·실거리 · `verify` 조건 판정과 답변 · `recommend` 추천 · `guide.collect` 가이드용 리뷰 수집 · `guide.write` 가이드 작성 · `reviews` 장소별 리뷰 근거.
- 백엔드는 캐릭터를 모른다. 어느 단계를 어느 캐릭터로 보여줄지는 5절 표(화면 쪽)가 정한다. 캐릭터 시안이 바뀌어도 백엔드는 그대로다.
- `status` 값: `working` · `done` · `failed` · `skipped`.
- 예시 재생 파일 `fixtures/turn-events.example.json`에 두 가지 흐름이 들어 있다.
  - `route-search`: 경로 검색. 추천이 검색 결과보다 먼저 도착하는 예다.
  - `clarify-location`: 위치 없는 질문에 되묻기.
  - 이벤트 속 데이터는 실제 실행 결과이고, `t` 값만 측정 범위 안에서 고른 예시다.
- 실제 서버에서 녹화한 흐름은 `fixtures/turn-events.recorded.json`에 있다(`t`도 실측).

**실제 동작 규칙** (구현 후 확정)

- **새 질문은 이전 질문을 취소한다.** 같은 세션에서 돌고 있던 턴의 스트림에는 `turn.done {cancelled: true, reason: "superseded"}`가 오고 닫힌다. 화면은 이전 `turnId`의 이벤트를 버리면 된다(6절 5번).
  - 답이 나가기 전에 취소된 질문은 대화 기록에 남아서, 다음 말이 그것을 고치는 말("이번엔 합정에서")이어도 알아듣는다.
  - 이미 답(또는 되묻기·오류)이 나간 턴이면 `settled: true`가 붙는다. 결과는 그대로 유효하고, 늦게 오던 추천만 끊긴 것이다.
- **`understood.action`별 모양**
  - `search`: `plan`(검색 계획) + `conditions`
  - `refine`: `filter`(좁히기 조건) + `conditions`. 이때 `route`·`search` 단계는 `skipped`로 온다
  - `clarify`: `clarify {question, reason, missing, options[{type, label}]}` + `conditions`. 추천이 끝나면 `turn.done {awaiting: "clarify"}`가 온다
    - `missing`: `origin`(어디서) · `destination`(어디까지) · `target`(무엇을)
    - `options[].type`: `geolocation`(📍 내 위치 버튼) · `input`(직접 입력). 📍 버튼은 출발지(`origin`)를 물을 때만 오고, `destination`·`target`이면 `input`만 온다
- **되묻기에 답하기**
  - 동네 입력: `POST /api/turn {session, replyTo: <되묻기 turnId>, clarifyOption: "input", message: "광교"}`
  - 내 위치: `POST /api/turn {session, replyTo, clarifyOption: "geolocation", message: "지금 내 위치 근처", clientLocation: {lat, lng}}`
  - 서버가 원래 질문과 합쳐서 다시 찾는다("…카페 (위치: 광교)"). 입력한 동네가 있으면 `clientLocation`이 함께 와도 입력이 이긴다.
  - `replyTo` 없이 입력창에 짧게("광교") 답해도 알아듣는다. 다만 찾을 것이 섞인 말("성수 빵집")은 새 질문으로 본다. 되묻기는 10분이 지나면 사라진다.
- **빠른 되묻기**: 판단 칸이 "위치 없음"으로 보면 해석을 기다리지 않고 약 6초에 되묻는다. 이때 `conditions`는 판단 칸이 뽑은 것이라 항목마다 `source: "decision"`이 붙는다. 해석 AI가 뽑은 조건에는 `source`가 없다.
- **`stage.status`가 오는 방식**
  - `route`: 반경 검색과 좁히기에서는 `skipped`, 경로·실거리 검색에서는 `working → done`
  - 되묻기 턴에서는 `search`·`route`·`verify` 이벤트가 오지 않는다
  - 오류가 나면 그때 일하던 단계가 모두 `failed`로 바뀐다. 추천은 따로 계속 간다
- **지도 이동**: 먼저 온 것부터 쓴다. ① 두 번째 `echo`의 `anchor` → ② `understood.plan.origin`에 좌표가 있으면 그곳("내 위치"일 때만 좌표가 붙는다. 해석 AI가 만든 좌표는 서버가 지운다) → ③ `places`의 `searchParams.location`. 뒤에 온 것이 앞의 것을 덮는다.
- **에코 좌표(`anchor`)**: 첫 번째 지명 칩을 카카오에서 찾아 **지하철역이나 행정구역(동·구·시)일 때만** 좌표를 붙인다. 같은 이름의 가게로 지도가 튀지 않게 하려는 것이다. 그래서 "시부야", "홍대"처럼 역·행정구역 이름이 아닌 칩은 좌표가 없다. 지명 칩이 없고 `clientLocation`을 보냈으면 그 좌표("내 위치")를 쓴다.
  - `source`: `station`(역) · `region`(행정구역) · `device`(내 위치)
  - "홍대입구", "건대입구"처럼 '입구'로 끝나면 역으로 찾는다.
  - 여러 구·도시에 같은 이름이 있는 동은 역으로 한 번 더 찾는다("신사동" → 신사역, "합정동" → 합정역, "목동" → 목동역). 그래도 정할 수 없으면("중구") 좌표를 붙이지 않는다.
  - **이어지는 질문**(직전 결과가 있을 때)에는 "내 위치" 좌표를 보내지 않는다. 좁히기 칩을 누를 때마다 지도가 내 위치로 튀었다 돌아오는 것을 막기 위해서다. 새 지명을 말하면("이번엔 합정에서") 그 지명 좌표는 온다.
  - 걸리는 시간: 보통 0.1초 안(캐시면 즉시), 최대 1.5초. `understood`가 먼저 나가면 두 번째 `echo`는 오지 않는다.
  - 기준점이 확정된 것은 아니다. 해석 결과(`understood`)나 검색 결과가 오면 그 좌표로 다시 옮긴다.
- **검증 결과(`places.response.meta.validation`)**: `{valid, fixes[{field, fix}], errors[{field, message}], warnings[{field, message}] (최대 20), warningCount}`. 터미널 파이프라인의 [5] 검증과 같은 규칙이다. 빠진 `id`·`categoryCode`·기준점은 백엔드가 먼저 채우고 `fixes`에 적는다. `valid:false`면 필수 필드가 빠진 장소가 있다는 뜻이니 7절 규칙대로 처리한다.
- **거리 제한 검색**("걸어서 5분"): 국내는 구글 길찾기가 없어 직선거리로 거른다. 이때 `places.response.meta.distanceMethod`가 `"straight-line"`이고, 거리는 `distance`(직선)에 담긴다. `travelDistance`는 실제 길 거리일 때만 온다. 화면은 직선일 때 "직선 400m"처럼 표시해 실제 걷는 거리와 구분한다.
- **`turn.done`은 추천을 기다린다.** 추천이 가장 늦는 단계라(13~75초) 답변을 다 보여 준 뒤에도 추천이(캐릭터)가 한동안 일하는 상태로 남는다.

### 4-2-1. 가이드 진행 스트림 (구현됨, 2026-09-24 밤)

가이드는 유료(장소당 약 $0.025)이고 3~4분 걸린다. 비용 확인 → 시작 → 진행 스트림 순서다.

1. `POST /api/guide {session, confirm:false}` → `{placesCount, estimatedCost, message}` (비용 미리보기, 호출 없음)
2. 사용자가 확인하면 `POST /api/guide {session, confirm:true}` → `{jobId, status:"running", estimatedSeconds, events}`
3. `GET {events}` (= `/api/guide/{jobId}/events`) → 턴과 같은 봉투 `{seq, t, type, data}`, 같은 다시 붙기 규칙(`Last-Event-ID`, 끝난 뒤 204)

| type | data | 화면 반응 |
|---|---|---|
| `guide.accepted` | `{jobId, placesCount, estimatedSeconds}` | 기록이 등장, 예상 시간 표시 |
| `stage.status` | `guide.collect`: `working` + `progress {done, total}` + `message`("리뷰 모으는 중 3/10")가 장소마다 온다 → `done`. 이어서 `guide.write`: `working` → `done` 또는 `failed` | 기록이 진행 문구 |
| `enriched` | `{places[]}`: 보강된 장소(평점·리뷰 수·사진 대리 주소·영업 여부·구글 한줄 소개). **`id`로 기존 카드에 합친다** | 카드에 평점·사진 채우기 |
| `budget` | `meta.budget`과 같은 모양. 리뷰 수집 뒤 한 번, 새 탭 페이지(사진 포함) 뒤 한 번 더 온다 | 예산 배지 |
| `guide` | `{sections[], tips[], warnings[]}` (양식: `.claude/skills/map-search/references/guide-schema.md`) | 앱 안 가이드 화면 |
| `error` | `{stage, message, recoverable}`. `stage`는 `guide.collect`·`guide.write`·`guide.page`. 작성만 실패하면 `recoverable:true`이고 장소 보강 결과는 유효하다. `guide.page`는 새 탭용 HTML만 실패한 것이라, 가이드 JSON을 이미 받았으면 `recoverable:true`다 | 해당 칸 오류 |
| `turn.done` | `{durationMs, url?, degraded}`. `url`은 예전 방식의 별도 HTML 페이지이고, 페이지를 못 만들었으면 없다 | 무대 정리 |

- 실측(2026-09-24): 리뷰 수집 10곳 2.6초, 가이드 작성(sonnet) 218초, 전체 221초.
- 한 세션에 가이드는 하나만 돈다. 도는 중에 다시 시작하면 같은 `jobId`와 `events`가 온다.
- `enriched`가 나간 순간부터 세션의 결과에도 평점·사진이 합쳐진다. 작성 중에 좁히기를 해도 보강된 값이 유지된다.
- 비용: 리뷰 조회(장소당 약 $0.025)는 7일 캐시가 있어 같은 장소로 다시 만들면 무료다. 새 탭용 페이지는 사진을 구글에서 직접 받아 넣으므로 가이드마다 사진 최대 10장이 사진 예산에 더해진다. 그날 사진 예산이 모자라면 페이지를 사진 없이 만든다.
- 폴링만 쓰는 화면은 `GET /api/guide/status?jobId=`의 `stage`·`progress`로 같은 표시를 할 수 있다.

### 4-3. 백엔드가 이번 리디자인을 위해 바꿀 것 (백엔드 세션 할 일)

표기: ✅ 완료(백엔드 0단계, 2026-09-24) · 🔶 일부 · 없음 = 아직

| 항목 | 내용 | 프론트 영향 |
|---|---|---|
| ✅ 단계 이벤트 | 4-2 구현. 추천은 턴 시작과 동시에 병렬로 부름 | 이벤트 기반 화면 |
| ✅ 에코 | 사전 기반 즉시 되짚기 + 지명 좌표 찾기(코드, AI 아님). 좌표는 역·행정구역만(4-2) | 에코 칩, 지도 선이동 |
| ✅ 되묻기 | 위치를 모르면 "강남역" 같은 기본값을 채우지 않고 `clarify`를 보냄 | 되묻기 카드 |
| ✅ 내 위치 | 사용자가 허락하면 `clientLocation{lat,lng}`을 기준점으로 씀 | 📍 버튼 (브라우저 위치 권한) |
| ✅ 모델 정책 | 판단은 sonnet(답변 포함), 모든 호출에서 도구를 끔. Jev는 실측 부분 통과, 도입은 하린 결정 대기. 맥 안에서 도는 복제판(openjev)은 실측에서 탈락 | 확정 전까지는 느린 쪽 기준 설계. Jev를 쓰게 되면 `understand` 단계가 짧아질 수 있음 |
| ⏸ 역할카드 통합 | 앱 속 지시문 대신 `.claude/agents/*.md`를 읽어 씀. **보류**: 번역기 역할카드는 참고 파일 9개를 도구로 읽는 터미널용이라, 그대로 쓰면 이해 단계가 느려지고 출력 형식이 달라진다. 하린 결정 대기 | 없음 |
| ✅ 칩 품질 | 결과 조정 칩도 사용자 목소리의 실행 가능한 문장만(지시문 + 코드 필터) | 칩 그대로 전송 가능 |
| ✅ 사진 대리 주소 | `photoUrl`을 구글 키 없는 대리 주소(`/api/photo?...`)로. 디스크 캐시, 하루 한도 | 이미지 주소가 바뀜 |
| ✅ 원본 필드 제거 | 장소마다 붙어 있던 `_raw`(원본 API 데이터)를 모든 응답에서 뺌(예전 `/api/search` 포함) | 응답이 가벼워짐 |
| ✅ 검증 흡수 | 응답을 보내기 전에 필수 필드를 검증·자동 수정하고, 결과를 `meta.validation`에 붙임 | 자가 점검과 짝 (7절) |
| ✅ 점검 보고 창구 | `POST /api/client-report` (프론트 자가 점검 결과 수신, 백엔드 `.cache/client-reports/`에 쌓임) | 7절 |
| ✅ 가이드 진행·결과 | 진행 스트림(리뷰 수집 n/10 → 작성 → 가이드 JSON, 4-2-1)과 status 확장 | 앱 안 가이드 화면 가능 |
| ✅ 새 화면 배포 | `web/dist`가 있으면 `/`에서 새 화면, 예전 화면은 `/legacy/` | 개발 중에는 새 화면이 8787 포트로 요청을 넘김 |

**단계 이벤트는 백엔드가 정하고 먼저 구현한다** (하린 결정). 리디자인 계획서의 트랙 C는 서버를 고치지 않고, 이 계약을 받아 화면에 연결하는 일만 한다. 계약을 바꿀 필요가 생기면 요청으로 남긴다.

**알려진 백엔드 문제** (프론트가 우회 설계할 필요 없음):
- 답변 요약이 상위 10곳만 보고 "10개를 찾았다"고 말하는데, 목록은 15곳이다. 프론트는 개수를 요약 문장에서 가져오지 말고 `places.length`로 센다.
- ~~국내(카카오) 검색인데 답변이 "구글 검색 결과에…"라고 말하는 오류~~ → 고침. 답변 AI에 검색 방식(반경·경로·실거리)과 국내/해외를 알려 준다(`38562ff`). 경로 검색인데 "경로를 확인할 수 없다"고 말하던 오류도 같이 고쳤다.
- ~~경로 검색 결과 15곳이 모두 출발지 근처에만 몰리던 문제~~ → 고침(`f164f7b`). 이제 경로 구간마다 골고루 뽑아 경로 순서로 보여 준다. `distanceFromStart`도 실제 누적 거리(예: 0 → 20.2km)다.
- "점심 먹을 곳" 결과 1위가 아이스크림 가게였다. 해석을 sonnet으로 바꾼 뒤 재현되지 않았다(1회 확인).
- "강남"을 강남역이 아니라 강남구청 근처로 잡는다(카카오 지명 검색의 첫 결과). 해석 AI가 "강남역"처럼 역을 붙이도록 지시를 고쳤지만, 사용자가 "강남"만 말하면 남을 수 있다.
- ~~"걸어서 N분" 같은 거리 제한 검색이 항상 실패하던 문제~~ → 고침(`7e4ca0f`). 국내는 직선거리로 거른다(위 규칙).
- ~~해석 AI가 검색 계획에서 리뷰 보강 값을 빠뜨리면 구글 유료 보강이 자동으로 돌던 구멍~~ → 고침(`7e4ca0f`). 검색 중 유료 보강은 이제 절대 돌지 않는다.

---

## 5. 캐릭터 배역 (지금 시스템 기준)

시안: `assets/map-agents-characters.png` (하린 제공). **시안일 뿐이며, 8종이 모두 지금 시스템과 맞지는 않는다.**

**원칙** (하린 결정 2026-09-24)
1. 배역은 지금 시스템의 실제 단계에서 출발한다. 캐릭터에 맞추려고 기능을 새로 만들지 않는다.
2. 기획이·여행이는 이번 리디자인에서 뺀다.
3. 계획에 없는 기능(여행 코스, 베스트 픽, 저장)은 화면·백엔드 모두 만들지 않는다. 리디자인 계획서(`docs/redesign-plan-2026-09-24.md` 3-1절)의 배역 제안 중 이 원칙에 어긋나는 것은 따르지 않는다.

**연결 표** (화면 쪽 소유). 백엔드는 `stage`만 보내고, 이 표가 캐릭터를 고른다.

| 시스템 단계 | 실제로 하는 일 | 캐릭터 | 진행 문구 예 |
|---|---|---|---|
| `echo` 이벤트 | 들은 것 되짚기, 지도 먼저 이동 | 지도까 | "지도를 먼저 펼쳐 둘게요" |
| `understand` | 질문 이해 → 검색 계획, 위치를 모르면 되묻기 | 통역사 (전용, 하린 확정) | "무엇을 찾는지 살펴보는 중" |
| `search` | 지도 API 검색·중복 제거·정렬 | 찾이 | "조건에 맞는 장소를 찾는 중" |
| `route` | 길 계산(경로 검색), 실제 이동거리로 거르기 | 지도까 | "강남→판교 길을 그리는 중" |
| `verify` | 조건 판정(거리·영업·평점·가격은 코드, 분위기 등은 AI) + 답변 작성 | 체크이 | "영업 여부와 조건을 확인하는 중" |
| `recommend` | 놓친 질문 방식·숨은 조건 제안 | 추천이 | "놓친 조건이 없는지 보는 중" |
| `guide.collect` → `guide.write` | 가이드용 리뷰 수집(n/10) → 가이드 작성 | 기록이 | "리뷰 모으는 중 3/10" → "가이드를 적는 중" |
| `reviews` | 장소별 리뷰 근거 보기 (유료 1회) | 발견이 | "리뷰에서 근거를 찾는 중" |
| — | — | ~~기획이~~ ~~여행이~~ | 이번 리디자인에서 제외 |

- **이해 단계(`understand`)는 전용 캐릭터를 둔다** (하린 확정, 2026-09-24). 기획이를 빼면서 비었던 자리에 번역기 에이전트를 맡는 "통역사"(사전 모양)를 새로 그린다. 캐릭터 이름·모양·동작의 정본은 리디자인 계획서(`docs/redesign-plan-2026-09-24.md` 3-1절)의 표다. 이 표와 다르면 계획서를 따른다. 백엔드는 단계 이름만 보내므로 영향이 없다.

**시안 문구 점검** — 캐릭터 소개 문구는 실제 하는 일과 맞춘다(8절 6번).

| 캐릭터 | 시안 문구 | 문제 | 수정 제안 |
|---|---|---|---|
| 찾이 | 조건에 맞는 장소를 열심히 찾아요 | — | 그대로 |
| 지도까 | 경로와 주변 정보를 정리해요 | — | 그대로 |
| 체크이 | 운영시간, 혼잡도, 리뷰 등 중요 정보를 확인해요 | 혼잡도 데이터가 없음 | "영업 여부·조건·리뷰 근거를 확인해요" |
| 추천이 | 상황에 맞는 최적의 선택을 제안해요 | 장소가 아니라 질문을 제안함 | "놓치기 쉬운 질문을 챙겨요" |
| 기록이 | 좋았던 장소와 경험을 저장해요 | 저장 기능이 없고 가이드를 적음 | "리뷰를 모아 가이드를 적어요" |
| 발견이 | 숨은 명소와 새로운 장소를 발견해요 | 새 장소를 찾지는 않음 | "리뷰에서 숨은 근거를 찾아요" |

**상태 표현**

| 상태 | 표현 |
|---|---|
| `working` | 움직임 + 말풍선에 진행 문구(`message`) |
| `done` | 완료 표시 후 잠시 뒤 쉬는 상태로 |
| `failed` | 머쓱한 표정 + 해당 칸 오류 안내 |
| `skipped` | 흐리게 (예: 경로 검색이 아닐 때의 지도까) |

여러 캐릭터가 동시에 일할 수 있다. 예: 시작 직후 찾이(이해)와 추천이, 경로 검색 중에는 찾이와 지도까.

---

## 6. 대기 연출 원칙 ("먼저 온 것부터" + 시각적 교란)

1. **먼저 온 것부터 보여준다.** 에코 → 이해 카드 → (추천 칩, 아무 때나) → 지도·목록 → 답변 순으로 채운다. 전체가 끝날 때까지 화면을 막지 않는다.
2. **가짜 진행률은 쓰지 않는다.** 퍼센트 막대 대신 실제 단계(어느 캐릭터가 무엇을 하는지)만 보여준다.
3. **화면이 튀지 않게 한다.** 답변 카드 자리는 뼈대 모양(skeleton)으로 미리 잡아 둔다. 늦게 온 추천 카드는 이미 읽고 있는 내용을 밀어내지 않는 위치에 넣는다.
4. **기다리는 동안 보여줄 콘텐츠:**
   - 에코 칩과 지도 선이동. 둘 다 코드라 즉시 나온다.
   - 질문 방식 팁 카드. 7가지 방식에서 뽑은 정적 문구로, 예를 들면 "'가는 길에'라고 말하면 경로 위에서 찾아요". 기다림이 곧 사용법 교육이 된다. 문구 원본은 `.claude/skills/map-search/references/recommend-playbook.md` 1절에 있다.
   - 빠른 곁가지는 AI가 아니라 코드나 정적 콘텐츠로 만든다. 지금 호출 방식에서는 haiku도 빠르지 않았기 때문이다(측정 34~102초).
5. **지난 질문의 이벤트는 버린다.** 새 질문을 보냈는데 이전 `turnId`의 이벤트가 늦게 오면 무시한다.
6. **긴 작업(가이드)은** 경과 시간, 현재 단계, 장소 진행(n/10)을 함께 보여준다.
7. **실패해도 남은 칸은 계속 산다.** 예: 답변이 실패해도 지도·목록·추천은 그대로 보여준다.

---

## 7. 자가 점검 (PageValidator 역할 흡수)

렌더링 검수 에이전트(PageValidator)는 은퇴했다. 그 역할을 앱이 스스로 한다.

| 점검 | 방법 | 실패하면 |
|---|---|---|
| 필수 필드 | 그리기 전에 `places[].id/lat/lng/placeUrl`, `searchParams.location` 확인. 백엔드도 먼저 검증함(4-3) | 빠진 장소는 목록에만 표시, 기준점이 없으면 첫 장소로 |
| 개수 | 그린 뒤 카드 수 = `places.length`, 마커 수 = 좌표 있는 장소 수 | 개발 모드 경고 + 보고 |
| 경로선 | `route`가 있으면 선이 실제로 그려졌는지 | 경로 없이 결과만 보여주고 안내 |
| 가이드 | `guide`가 있으면 가이드 화면이 열리는지 | 보고 |
| 오류 포착 | 브라우저 오류와 처리 안 된 약속 실패(`window.onerror`, `unhandledrejection`) | 흐름을 막지 않는 알림 + 보고 |
| 표시 누락 | 받은 데이터 필드 중 화면에 안 그린 것 목록 (개발 모드 전용) | 개발 모드 목록 |

보고는 `POST /api/client-report {turnId, page?, checks[{id, expected, actual, ok}], errors[]}`로 보낸다(구현됨). 헤더 `Content-Type: application/json`, 본문 256KB 이하. 점검 50개·오류 20개까지 받고 긴 값은 500자로 자른다. 분당 60건을 넘으면 429가 오니, 같은 오류는 화면에서 묶어 한 번만 보낸다. 하루 기록이 5MB를 넘으면 `stored:false`로 답하고 저장은 하지 않는다. 실패한 점검은 백엔드 로그에도 찍힌다. 백엔드도 응답 전에 같은 필수 필드를 검증해 `meta.validation`으로 알려 준다(4-2).

원칙: **수집한 데이터는 반드시 보여준다.** 데이터는 있는데 화면에 없는 것은 버그다(루트 `CLAUDE.md` 결과 통합 규칙 7).

---

## 8. 정직성·비용 규칙 (반드시)

1. **확인 불가 조건을 숨기지 않는다.** "주차", "노키즈존"처럼 지도 API가 주지 않는 조건도 "확인 필요"로 끝까지 보여준다.
2. **근거의 출처를 표시한다.** API로 확인했는지, 리뷰에서 봤는지, 추정인지를 태그로 구분한다(지금 카드별 근거 배지 방식 유지).
3. **유료 작업은 비용을 먼저 보여주고 확인받는다.** 대상은 가이드 생성과 리뷰 근거 보기, 그리고 `cost: "paid"`인 추천 칩이다.
4. **장소 링크(`placeUrl`)는 모든 장소에 단다.**
5. **경로선은 `route.decodedPoints`를 그대로 그린다.** 출발지와 도착지를 직선으로 잇거나 좌표를 직접 만들지 않는다.
6. **캐릭터 문구와 안내 문구는 실제 기능과 맞춘다**(5절 수정 제안 참고).
7. **API 키가 브라우저로 새지 않게 한다.** 사진은 백엔드 대리 주소만 쓴다(`photoUrl`에 이미 대리 주소가 들어 있다).
8. **`openNow: null`은 "모름"이다.** "영업 종료"로 보이지 않게 한다.

---

## 9. 지금 앱에서 이어받을 것

이미 명세되고 구현된 것들이라 리디자인에서도 기능은 유지한다. 모양은 바꿔도 된다.
- 조건 배지, 카드별 근거 배지(출처 태그), 평점 분포 막대, 일본 평점 보정, 가격대 배지 — 명세: `docs/ux-evidence-modules.md`
- 경로 이탈 거리, 마커 묶음, 목록↔지도 선택 연동, 모바일 화면 전환, 예산 배지, 가이드 비용 확인, 이전 결과 흐리게

---

## 10. 결정이 필요한 것 (하린)

확정된 것: 단계 이벤트는 백엔드가 정하고 먼저 구현 · 배역은 지금 시스템 기준(기획이·여행이 제외) · 계획 밖 기능(여행 코스, 베스트 픽, 저장)은 앞뒤 모두 제외.

| 결정 | 선택지 |
|---|---|
| ~~이해 단계 캐릭터~~ | ✅ 전용 캐릭터(통역사)로 확정 — 리디자인 계획서 3-1절 |
| ~~가이드 보는 곳~~ | ✅ 앱 안 화면 (하린 지시, 리디자인 계획서 9장) |
| 작업 중 새 질문 | 리디자인 계획서 기본값은 "입력 허용, 이전 질문 취소"이고, 백엔드는 이미 그렇게 동작한다(새 턴이 이전 턴을 취소, 4-2). 잠금을 고르면 화면에서만 막으면 된다 |
| 캐릭터 문구 | 5절 수정 제안 수용 여부 |
| ~~모바일 우선 여부~~ | ✅ 반응형 웹앱 하나 (하린 지시, 리디자인 계획서 9장) |
| 지도 배경 타일 제공처 | CARTO 키 발급 / 다른 무료 타일 / 카카오 지도(JavaScript 키 필요). 지금 CARTO는 키 없이 부르면 워터마크가 찍힘 |

---

## 11. 참고 파일 (절대 경로)

| 파일 | 내용 |
|---|---|
| `/Users/jinharin/Desktop/Harin-projects/programming/MapSearchAgents/docs/frontend-brief/fixtures/` | 실제 응답 샘플, 단계 이벤트 예시 |
| `/Users/jinharin/Desktop/Harin-projects/programming/MapSearchAgents/docs/frontend-brief/assets/map-agents-characters.png` | 캐릭터 시안 |
| `/Users/jinharin/Desktop/Harin-projects/programming/MapSearchAgents/app/public/` | 지금 프론트엔드(index.html, app.js, app.css) |
| `/Users/jinharin/Desktop/Harin-projects/programming/MapSearchAgents/app/server.mjs` | 지금 백엔드 (읽기만) |
| `/Users/jinharin/Desktop/Harin-projects/programming/MapSearchAgents/docs/ux-evidence-modules.md` | 근거 UI 모듈 명세 |
| `/Users/jinharin/Desktop/Harin-projects/programming/MapSearchAgents/docs/pipeline-schema.md` | 데이터 양식 정본 |
| `/Users/jinharin/Desktop/Harin-projects/programming/MapSearchAgents/.claude/agents/recommender.md` | 추천이의 역할과 출력 양식 |
| `/Users/jinharin/Desktop/Harin-projects/programming/MapSearchAgents/.claude/skills/map-search/references/recommend-playbook.md` | 7가지 질문 방식(팁 카드 문구 원본) |
| `/Users/jinharin/Desktop/Harin-projects/programming/MapSearchAgents/docs/agent-audit-2026-09-24.md` | 에이전트 구성 점검 보고서 |

### fixtures 안내

| 파일 | 내용 | 출처 |
|---|---|---|
| `search-response.route.json` | 경로 검색 응답 (장소 15, 경로 좌표 190) | 2026-09-24 실제 앱 응답 |
| `search-response.kids.json` | 아이 동반 카페 응답 (확인 불가 조건 포함) | 2026-09-24 실제 앱 응답 |
| `search-response.timeout-error.json` | 해석 60초 초과로 실패한 응답 | 2026-09-24 실제 앱 응답 |
| `guide-data.shibuya-ramen.json` | 구글 장소(평점·사진·영업) + 가이드 | 2026-07-09 앱 생성 데이터, 구글 키는 `REDACTED` 처리 |
| `recommendations.sonnet.json` | 추천이 출력 7건 | 2026-09-24 실제 실행 (sonnet) |
| `turn-events.example.json` | 단계 이벤트 재생용 예시 2흐름 | 실제 데이터 + 예시 시간 |
| `turn-events.recorded.json` | 실제 서버에서 녹화한 단계 이벤트 흐름(되묻기→답, 경로 검색, 좁히기, 새 질문으로 취소) | 2026-09-24 실측, `t`도 실제 값 |
| `guide-events.recorded.json` | 해외 질문 턴 → 가이드 비용 미리보기 → 시작 → 가이드 진행 스트림 → 끝난 뒤 status | 2026-09-24 밤 실측. 공개 저장소라 구글 리뷰 원문·번역문·작성자 이름은 가림 |

모든 샘플에서 `_raw` 필드는 뺐다(백엔드도 이제 모든 응답에서 뺀다). 0단계 전에 녹화한 샘플(`search-response.*`, `turn-events.*`)에는 `meta.validation`이 없다.

---

## 12. 작업 방식 제안 (리디자인 세션용)

1. 화면을 만들기 전에 하린과 관계 명세부터 확정한다. 하린 전역 규칙의 웹 작업 경로를 따른다(`web-design-interview`, `wireframe-blueprints`).
2. 목 서버로 먼저 만든다. `turn-events.recorded.json`(실측)이나 `turn-events.example.json`을 `t` 순서대로 재생하면 대기 연출까지 시험할 수 있다.
   - 실제 서버 흐름은 `http://localhost:8787/dev/turns`(백엔드 개발용 확인 화면)에서 눈으로 보거나, `node scripts/eval/turn-smoke.mjs "질문" --base=http://localhost:8787`로 시간표를 찍어 볼 수 있다. 확인 화면은 해외 결과일 때 가이드 스트림까지 시험할 수 있다(유료).
   - 예전 화면은 `http://localhost:8787/legacy/`에 있다. `web/dist`가 생기기 전까지는 `/`도 예전 화면이다.
3. 브라우저 확인은 Aside CLI(`mcp__aside__repl`)로 한다. Playwright 계열은 쓰지 않는다.
4. 지금 앱 실행:

   ```bash
   npm ci --omit=dev
   npm run app   # http://localhost:8787
   ```

5. 비용 주의: 구글 검색·리뷰는 하루 한도(검색 30회, 리뷰 60회)가 있고 실제 돈이 든다. 개발 중에는 fixtures와 국내(카카오, 무료) 질문 위주로 쓴다. 같은 질문은 캐시(`.cache/`)에서 무료로 다시 나온다.
