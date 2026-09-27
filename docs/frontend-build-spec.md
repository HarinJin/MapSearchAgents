# 새 화면 구현 발주서 (2026-09-25)

> 이 문서로 하린이 얻는 것: 와이어프레임 v3를 실제로 동작하는 반응형 웹앱(`web/`)으로 만드는 작업을 여러 에이전트가 나눠 할 때, 모두가 같은 부품 목록·폴더·규칙을 보고 일하게 하는 것.
>
> **정본 순서** (위가 이긴다): 이 문서 → `docs/wireframe-2026-09-24.md` 0절(v3) → 같은 문서 1~6절 → `docs/redesign-plan-2026-09-24.md` 2-2·2-5·2-6·11절 → 데이터 모양은 항상 `docs/frontend-brief/README.md`(발주서) 3·4·6·7·8절과 `fixtures/`.
> 계획서 2-3·2-4절(v1 부품표·배치)은 이 문서로 대체됐다. 조작 가능한 시안: `web/wireframes/map-shell.html`, 캐릭터: `web/wireframes/characters.html`·`cast.js`·`eye-rig.js`.

---

## 1. 기술 선택 (확정)

| 항목 | 선택 | 비고 |
|---|---|---|
| 번들러·언어 | Vite + React 19 + TypeScript(strict) | `web/package.json`은 루트와 따로 |
| 스타일 | Tailwind CSS v4 + shadcn/ui (CSS 변수 방식) | 색·간격·모서리는 전부 토큰(3절) |
| 부품 기록 | Storybook 9 (react-vite) | 부품마다 `*.stories.tsx` |
| 상태 | zustand | 턴 상태, 결과, 찜, 기록 |
| 지도 | **MapLibre GL JS + OpenFreeMap** (하린 결정 2026-09-25) | 키 없음. 스타일은 OpenFreeMap `positron` 기반으로 애플 지도처럼 차분하게 덮어쓴다. 라벨은 `name:ko` → `name` 순. React 연결은 `react-map-gl/maplibre` |
| 움직임 | `motion`(framer-motion) | 카드 끌기·날아가기·시트. `prefers-reduced-motion`이면 끈다 |
| 아이콘 | lucide-react | SF Symbols는 쓰지 않는다(라이선스) |
| 브라우저 저장 | IndexedDB (`idb-keyval` 수준의 얇은 도구) | 질문 기록 |
| 개발 서버 | `/api` → `http://127.0.0.1:8787` 넘기기 | 백엔드는 `npm run app`(루트)로 켠다 |

- 서버는 `web/dist`가 있으면 `/`에서 새 화면을 내보낸다(발주서 변경 15). 빌드 결과 경로를 바꾸지 않는다.
- **백엔드 파일(`app/`, `scripts/`, 루트 `package.json`)은 읽기만 한다.** 계약이 모자라면 `docs/frontend-build-requests.md`에 요청으로 적는다.

## 2. 폴더

```
web/
  package.json · vite.config.ts · tsconfig*.json · index.html · components.json(shadcn)
  .storybook/
  scripts/checks/        check-orphans.mjs · check-tokens.mjs · (토큰 CSS 생성기)
  scripts/sprite/        (기존, 건드리지 않음)
  assets-src/            (기존 원본 그림, 건드리지 않음)
  wireframes/            (기존 시안, 건드리지 않음)
  public/agents/         캐릭터 머리 PNG 4장 (assets-src에서 복사, 이름: interpreter.png 등)
  src/
    main.tsx · App.tsx
    tokens/              tokens.ts(원본) → 생성된 tokens.css
    styles/globals.css
    screens/MapScreen.tsx
    components/<역할군>/<부품>.tsx + <부품>.stories.tsx
    components/registry.ts
    lib/api/             types.ts · turnClient.ts(실제 SSE) · mockClient.ts(fixtures 재생) · guideClient.ts · reviewsClient.ts
    lib/store/           turnStore.ts · resultsStore.ts(카드 뭉치·찜·결정)
    lib/history/         IndexedDB 기록(최근 20 + 즐겨찾기)
    lib/self-check/      발주서 7절 점검 + /api/client-report
    lib/geo/             20m 묶음 · 경로 이탈 거리 · 거리 표기
    lib/cast.ts          단계→캐릭터 표 (web/wireframes/cast.js를 옮긴 것, 얼굴 자리 값 그대로)
```

- fixtures는 복사하지 않고 별칭 `@fixtures` → `../docs/frontend-brief/fixtures`로 읽는다.

## 3. 토큰 (계획서 2-2 + 와이어프레임 6절)

- 원본은 `src/tokens/tokens.ts` 한 곳. 값마다 `source: 'HIG' | '하린' | '파생'`과 한 줄 설명.
- 여기서 CSS 변수(라이트·다크), Tailwind v4 `@theme`, shadcn 변수(`--primary` 등 → 애플 토큰 연결)를 만든다.
- 스토리북 토큰 페이지는 `tokens.ts`를 직접 읽어 자동으로 그린다(손으로 표를 쓰지 않는다).
- 확정값: 플로팅 간격·가장자리 `10px`(하린), 최소 터치 `44px`(HIG), 입력 글자 `16px` 이상, 시스템 파랑 `#007AFF`/`#0A84FF`(HIG), 가운데 줄 `560px`, 카드 `320×380`/`290×300`, 캐릭터 `132`/`88`/`44`, 캐릭터 걸침 `18px`, 넘기기 거리 `110px`, 간격 `4/8/12`.
- 유리 패널: 흐림+반투명+얇은 밝은 테두리. 저사양 대체(불투명)와 한 화면 유리 개수 상한을 토큰으로.
- 글꼴: `-apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Pretendard Variable", sans-serif`. Pretendard는 CDN(jsdelivr)으로.
- 지도 스타일 색(물·길·땅·라벨)도 토큰으로 둔다.

## 4. 화면 배치 (v3, 와이어프레임 0·3절 요약)

```
MapScreen
├─ MapStage (지도, 화면 전체)
│   └─ map-layer 부품들 (지도 좌표 기준)
└─ ShellOverlayFrame (격자, 빈 곳은 지도가 클릭을 받음, 가장자리·간격 10px, 안전 영역 여백)
    넓은 화면(≥1024): 열 = 지도 영역(가운데 줄 minmax(0,560), 오른쪽 위에 조작) | 목록창 {list-w}
    (2026-09-27 하린 지시: 목록창은 오른쪽 — 오른쪽으로 넘긴 찜 카드가 날아가는 방향과 맞춘다)
    중간(768~1023): 목록창은 접힌 상태가 기본
    좁은 화면(≤767): 한 열. 명령창 + 목록창을 ShellSheet 하나로 묶어 아래에 둔다
    ├─ SearchUnderstoodPill (위 가운데)
    ├─ ControlSlot: MapControlZoom · MapControlFitResults · MapControlMyLocation · ShellThemeToggle · ShellBudgetBadge (지도 영역 오른쪽 위, 목록창 바로 왼쪽)
    ├─ ResultsListPanel (넓음: 오른쪽 전체 높이, 접기 가능 / 좁음: 명령창 아래로 열리는 시트)
    │   ├─ 머리줄: 결과 N곳 · ResultsSortToggle · RouteSummary(경로 검색일 때) · 접기
    │   ├─ ResultsLikeZone (찜 칸: 날아온 카드가 쌓임 + 찜한 곳마다 "여기로 결정")
    │   └─ ResultsListRow ×N (♥ 찜 / ✕ 넘김 / ✓ 결정, 맨 위 카드와 같은 줄 강조)
    ├─ DeckSlot (가운데, 명령창 바로 위) — 2026-09-27 하린 지시: 결과가 와도 평소엔 비워 두고(지도엔 마커만),
    │   마커·목록 줄·"카드로 넘겨 보기"를 눌렀을 때만 그 마커 자리에서 카드가 커져 나온다(✕·Esc·빈 지도 누르면 마커로 돌아감)
    │   ├─ 첫 화면: SearchStarterChips (평소엔 추천 한 줄, 누르면 7가지 질문 방식 예시 목록이 펼쳐짐 — 2026-09-27)
    │   ├─ 되묻기: SearchClarifyCard
    │   ├─ 결과: ResultsSwipeDeck(PlaceSwipeCard ×N, 묶음 마커면 부채꼴) + ResultsDeckActions
    │   ├─ 다 넘김: PlaceShortlist
    │   ├─ 결정: PlaceChosenCard
    │   └─ 실패: AnswerErrorCard
    └─ DockSlot (가운데 아래)
        ├─ AgentStage (명령창 윗변 왼쪽에 18px 걸침): AgentCharacter 크게 + 작게 0~2 + AgentBubble
        │   답변 전에는 같은 자리에 AgentWorkStage (캐릭터를 크게 — 통역사 →지도 검색 꾸러미→ 검수원 · 조언가, 말풍선으로 일 넘겨주기).
        │   캐릭터를 감싸는 판·테두리는 두지 않는다(2026-09-27 하린 지시)
        └─ SearchDock: SearchChipRow(에코 → 추천·결과 조정 칩) + 입력줄(🕘 HistoryPanel 열기 · SearchQueryField · 보내기)
  떠서 열리는 것: HistoryPanel(넓음 왼쪽 / 좁음 아래 시트) · AnswerSheet(말풍선 누르면 답변 전체) · GuideView(앱 안 가이드) · ShellNotice(흐름 안 막는 알림)
```

- 간격은 전부 부모의 `gap`/`padding`. 슬롯 부품(`ShellOverlayFrame`, `ShellSheet`, 지도 좌표 부품) 밖에서 `position:absolute/fixed` + 픽셀 좌표 금지.
- 화면 폭마다 부품을 따로 만들지 않는다. DOM에 명령창·목록창은 한 번씩만 있다.

## 5. 부품 대장 (역할군 · 담당)

담당: **A** = 부품공 A(`fe-kit` ask), **B** = 부품공 B(`fe-kit` results), **C** = 부품공 C(`fe-kit` map). 공용(foundation·shell)은 A만 고친다.

| 역할군 | 부품 | 발주서 요소 | 담당 |
|---|---|---|---|
| foundation | shadcn 원본(Button, Input, Badge, Sheet/Drawer, Popover, Dialog, Tooltip, ScrollArea, Skeleton)에 애플 토큰 입힘 | — | A |
| shell | ShellOverlayFrame, ShellSheet, ShellGlassPanel, ShellBudgetBadge, ShellNotice, ShellSkeleton | 3-1 예산 배지, 6절 뼈대 | A |
| search | SearchDock, SearchQueryField, SearchChipRow, SearchStarterChips, SearchUnderstoodPill, SearchClarifyCard, SearchRecommendChip(이유·확인 가능 여부·유료 표시, 유료면 확인 후 전송) | 3-2 입력창·첫 화면·에코·이해·되묻기·추천 | A |
| answer | AnswerSheet(요약·조건 배지·한계·결과 조정 칩), AnswerConditionBadge, AnswerErrorCard | 3-2 답변·오류 | A |
| history | HistoryPanel, HistoryTurnItem(질문·시각·결과 수·별·다시 보내기), HistoryFavoriteToggle | 계획서 2-6 | A |
| results | ResultsSwipeDeck, ResultsDeckActions, ResultsListPanel, ResultsListRow, ResultsLikeZone, ResultsSortToggle, ResultsStaleVeil("3시간 전 결과") | 3-2 결과 목록·이전 결과 흐리게 | B |
| place | PlaceSwipeCard, PlaceShortlist, PlaceChosenCard, PlacePhoto, PlaceDistance, PlaceRating(분포 막대·일본 보정), PlaceOpenStatus(`null`=모름), PlacePriceBadge, PlaceEvidenceBadge(출처 태그), PlaceReviewEvidence(유료 확인), PlaceMapLink(필수) | 3-3 전부 | B |
| guide | GuideCostConfirm, GuideProgress(경과 시간·단계·n/10), GuideView | 3-5 | B |
| map-layer | MapStage, MapLayerAnchorPin, MapLayerDestinationPin, MapLayerRouteLine(좌표 그대로), MapLayerRadiusRing, MapLayerPlaceMarker(기본·맨 위·넘김·찜 ♥·결정), MapLayerClusterMarker(20m), MapLayerDeviationLine | 3-4 | C |
| map-control | MapControlZoom, MapControlFitResults, MapControlMyLocation | — | C |
| route | RouteSummary(경로 정보·이탈 거리) | 3-4 경로 이탈 | C |
| agent | AgentStage, AgentCharacter(`eye-rig.js`를 React로, 상태 6가지·따라보기·destroy), AgentBubble, AgentTipCard(`.claude/skills/map-search/references/recommend-playbook.md` 1절 문구) | 3-1 캐릭터 무대·상단 바 | C |

- 발주서 3-1 "상단 바(지금 무엇을 하는지)"는 AgentBubble + SearchUnderstoodPill이 맡는다. 3-1 "모바일 화면 전환"은 ShellSheet 열고 닫기가 맡는다.
- 부품은 데이터를 props로만 받는다(가게나 서버를 직접 부르지 않는다). 가게(store)·서버 연결은 MapScreen과 `lib/`가 한다. 예외: 없음.
- 모든 스토리는 fixtures의 실제 데이터를 쓴다. 가짜 데이터를 새로 지어내지 않는다.

## 6. 데이터와 흐름 (연결공 `fe-assembler`)

- 타입: 발주서 4절 + `docs/pipeline-schema.md` 2절 + fixtures에서 `lib/api/types.ts`를 만든다. 이벤트는 `{seq, t, type, data}` 봉투의 판별 합집합.
- 실제 서버: `POST /api/turn` → `EventSource(events)`. `turn.done`이면 닫는다. 새 질문을 보내면 이전 `turnId` 이벤트는 버린다. 되묻기 답(`replyTo`, `clarifyOption`), 취소(`/cancel`), 내 위치(`clientLocation`, 이어지는 질문에는 안 보냄).
- 목 서버: 주소에 `?mock=<흐름 이름>`이 있으면 `turn-events.recorded.json`·`turn-events.example.json`의 흐름을 `t` 순서대로 재생한다(`?speed=4`로 빠르게). 목과 실제는 같은 인터페이스.
- 지도 이동 순서: 두 번째 `echo.anchor` → `understood.plan.origin` 좌표 → `places.searchParams.location`. 뒤에 온 것이 덮는다.
- 단계→캐릭터: `lib/cast.ts`. AI 4단계(`understand`·`verify`·`recommend`·`guide.write`)만 캐릭터가 있다. 나머지 단계는 AgentBubble 문구만.
- 먼저 온 것부터, 가짜 진행률 없음, 실패한 칸만 오류, 늦은 추천은 읽는 내용을 밀지 않는 칩 줄로(발주서 6절).
- 질문 기록: 턴이 끝나면 저장(이해·장소·답변·추천·찜·결정·가이드·리뷰 근거). 최근 20개, 21번째에서 즐겨찾기 아닌 가장 오래된 것 삭제. 펼치면 API 호출 없이 저장본을 그리고 "N시간 전 결과"를 붙인다. 저장 실패는 ShellNotice.
- 자가 점검(발주서 7절): 개수·경로선·필수 필드·가이드·오류 포착. `POST /api/client-report`, 같은 오류는 묶어서, 분당 60건 이하.

## 7. 공통 규칙 (모든 에이전트)

1. **git**: `git add`·`git commit`·`git stash`·`git checkout`을 하지 않는다. 같은 저장소에서 백엔드 세션이 동시에 커밋한다. 커밋은 감독이 한다.
2. 백엔드 파일과 `web/wireframes/`·`web/assets-src/`·`web/scripts/sprite/`는 고치지 않는다.
3. 토큰이 아닌 색(hex·rgb)·px·ms를 부품 코드에 직접 쓰지 않는다. 꼭 필요하면 토큰을 먼저 추가한다(토큰은 토큰장인 몫이지만, 부품 단계에서는 `tokens.ts`에 항목을 더하고 보고에 적는다).
4. 문구는 한국어, 사용자 말투. 캐릭터 문구는 실제 기능과 맞춘다(발주서 8절 6번).
5. 발주서 8절 정직성·비용 규칙은 전부 지킨다: 확인 불가 조건 표시, 출처 태그, 유료는 비용 먼저, 모든 장소 링크, 경로선 좌표 그대로, 키 노출 금지, `openNow:null` = 모름.
6. 브라우저 확인은 Aside(`mcp__aside__repl`)만. playwright 계열 금지.
7. 끝나면 `npm run typecheck`, `npm run build`, (해당되면) `npm run build-storybook`을 돌려 결과를 보고한다.
8. 보고는 한국어로, 만든 파일(절대 경로), 돌린 명령과 결과, 남은 문제.
