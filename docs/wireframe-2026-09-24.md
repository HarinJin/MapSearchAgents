# 지도 화면 와이어프레임 (단계 0, 2026-09-24)

> 이 도면으로 하린이 얻는 것: 색·글꼴을 입히기 전에 "무엇이 어디에, 무엇을 기준으로 놓이는가"를 한 장으로 확정하는 것. 확정되면 이 도면이 부품 제작(트랙 A)의 기준이 된다.
>
> 라우팅: **웹앱(SaaS 셸) 기저 + 지도 오버레이 변형.** 1차 목적이 과업 완수(묻기 → 결과 확인)라 SaaS 셸을 기저로 하되, 사이드바 대신 지도가 화면 전체를 차지하고 모듈이 그 위에 뜬다.
> 근거 문서: 계획서 `docs/redesign-plan-2026-09-24.md` 2-3~2-6절, 발주서 `docs/frontend-brief/README.md` 3절·6절.
> 표기: 와이어프레임 단계라 구체 수치 대신 슬롯(`{…}`)만 쓴다. 하린 지정값 10px는 `{float-gap}`에 매핑된다.

---

## 1. 목적과 흐름

- **1차 행동 (단 하나)**: 검색창에 말로 묻고 보내기. 유료 작업(가이드 만들기, 리뷰 근거 보기)은 2차 행동으로 시각 위계를 낮춘다.
- **흐름**: 묻기 → (기다리는 동안 캐릭터·팁) → 이해 확인 → 결과(지도 + 목록) → 답변 → 장소 살펴보기 → (선택) 가이드. 지난 질문은 접힌 기록에서 다시 펼친다.

| # | 존 | 역할 (흐름 단계) | 아키타입 |
|---|---|---|---|
| 0 | MapStage | 모든 존의 바탕. 지도는 항상 화면 전체 | full-bleed map + overlay slots |
| 1 | SearchSlot | 1차 행동. 입력 + 에코 칩 + 기록·즐겨찾기 진입 | floating search bar |
| 2 | ConversationSlot | 지난 질문(접힘) + 지금 질문의 카드 묶음 | floating panel / bottom sheet (같은 존) |
| 3 | AgentSlot | 기다리는 동안 캐릭터 무대 + 팁 | floating stage |
| 4 | ControlSlot | 지도 조작 + 예산 배지 | floating control stack |
| 5 | NoticeSlot | 흐름을 막지 않는 알림 | top-center toast |
| — | PlacePeek | 마커를 눌렀을 때 마커 옆에 뜨는 작은 카드 | 슬롯이 아니라 마커에 붙음 (지도 좌표 기준) |

순서 근거: 과업 접근성. 1차 행동(Search)이 시선 시작점인 왼쪽 위, 결과를 읽는 곳(Conversation)이 그 바로 아래로 이어져 시선이 한 줄로 내려간다. 캐릭터는 읽기 흐름을 가리지 않도록 결과 패널 바깥(아래 가운데)에 둔다. 지도 조작은 오른손·오른쪽 가장자리 관례를 따른다.

---

## 2. 12컬럼 도면

### 넓은 화면 (1024 이상)

```
|1 |2 |3 |4 |5 |6 |7 |8 |9 |10|11|12|
[ SearchSlot (col 1-4)    ]        [ NoticeSlot (5-8) ]            [Ctrl]
[ ConversationSlot        ]                                        [ 12 ]
[ (col 1-4, 아래 끝까지,  ]                                        [Budg]
[  안에서 스크롤)         ]
[  · 지난 질문 줄 ×N      ]          (지도 MapStage, 1-12 전체)
[  · 지금 질문 카드 묶음  ]
[                         ]        [ AgentSlot (col 5-8) ]
```

- **그리드 재정의 (W3)**: 지도는 뷰포트 전체(full-bleed). 12컬럼은 슬롯 위치를 읽기 위한 기준선일 뿐이고, 슬롯은 뷰포트 가장자리에서 `{float-inset}` 안쪽에 붙는다.
- **공간 모델 (W4)**: 혼합(hybrid). SearchSlot·ConversationSlot 폭은 Fixed(`{panel-w}`, 1024~1279는 `{panel-w-compact}`). 도면의 col 1-4는 1280 기준 근사다. MapStage는 Fill, AgentSlot은 Hug(최대 `{stage-w}`), ControlSlot은 Hug.

### 좁은 화면 (767 이하)

```
|1        …        12|
[ SearchSlot 전폭     ]
[             [Ctrl] ]
[      (지도)        ]
[ AgentSlot ──────── ]  ← 시트 윗가장자리에 붙어 같이 오르내림
[ ConversationSlot   ]  ← 바텀시트 3단: 살짝 · 절반 · 전체
[  (시트)             ]
```

---

## 3. 관계 트리

모든 간격·정렬은 부모 소유. 슬롯끼리, 슬롯 안 모듈끼리 간격은 `{float-gap}`.

```
MapScreen [page] 방향:겹침(z) 프리미티브:Layer
├─ MapStage [organism] sizing:Fill(가로·세로) z:{z-map}
│  ├─ MapLayer.AnchorPin / DestinationPin / RouteLine / RadiusRing / DeviationLine [atom] (지도 좌표 기준)
│  ├─ MapLayer.PlaceMarker ×N / ClusterMarker ×N [atom] (지도 좌표 기준)
│  └─ PlacePeek [molecule] sizing:Hug(최대 {peek-w}) 기준:선택된 마커 · 마커와 간격 {space-s} · 화면 밖으로 나가면 반대편으로 뒤집음
└─ OverlayFrame [organism] sizing:Fill padding:{float-inset}(+기기 안전 영역) z:{z-float} 포인터:통과(빈 곳은 지도가 받음)
   ├─ LeadingColumn [organism·Stack] 방향:수직 gap:{float-gap} sizing:Fixed({panel-w}) × Fill(세로) 정렬:start
   │  ├─ SearchSlot [molecule·Stack] sizing:Hug(세로) 방향:수직 gap:{space-s} padding:{space-m} 재질:{material-thick}
   │  │  ├─ SearchRow [Cluster] 방향:수평 gap:{space-s}
   │  │  │  ├─ SearchQueryField [atom] sizing:Fill (글자 {fs-body}, 16px 이상)
   │  │  │  ├─ HistoryFavoritesButton [atom] sizing:Fixed({hit-min})
   │  │  │  └─ SendButton [atom] sizing:Fixed({hit-min}) ← 1차 행동, 유일한 강조색 버튼
   │  │  └─ SearchEchoChips [Cluster] 방향:수평 줄바꿈 gap:{space-xs} (턴 진행 중에만)
   │  └─ ConversationSlot [organism·Stack] sizing:Fill(세로) 방향:수직 gap:{space-s} padding:{space-m} 재질:{material-regular} 넘침:안에서 스크롤
   │     ├─ (빈 상태) SearchStarterCard [molecule] ← 질문이 하나도 없을 때만. 7가지 질문 방식 예시 칩
   │     ├─ HistoryTurnItem ×(0~20) [molecule·Cluster] 방향:수평 gap:{space-s} (질문 1줄 말줄임 · 시각 · N곳 · 별)
   │     │  └─ (펼침) TurnBody ← 아래 "지금 질문"과 같은 부품을 재사용. 한 번에 하나만 펼침
   │     └─ CurrentTurn [organism·Stack] 방향:수직 gap:{space-s}
   │        ├─ SearchUnderstoodCard | SearchClarifyCard [molecule] (자리 미리 잡음: skeleton)
   │        ├─ RecommendSlot [molecule] 높이 예약 = 칩 1줄. 추천 0개면 질문 방식 팁 1줄로 채움(접지 않음 → 아래 내용이 튀지 않음)
   │        ├─ AnswerCard [molecule] (skeleton 예약) · AnswerErrorCard는 같은 자리
   │        ├─ ResultsSheet [organism·Stack] 방향:수직 gap:{space-s}
   │        │  ├─ ResultsHeader [Cluster] 방향:수평 gap:{space-s} (N곳 · RouteSummary · ResultsSortToggle)
   │        │  ├─ PlaceCard ×N [molecule] (loading: skeleton 3장 / empty: "못 찾았어요" + 범위 넓히기 칩)
   │        │  └─ GuideLauncher [molecule] ← 2차 행동, 강조색 쓰지 않음
   │        └─ (가이드 열림) GuideView가 CurrentTurn 자리를 대신함 + 뒤로 버튼
   ├─ CenterColumn [organism·Stack] 방향:수직 정렬:center sizing:Fill 사이:space-between
   │  ├─ NoticeSlot [molecule·Stack] 방향:수직 gap:{float-gap} sizing:Hug(최대 {notice-w}) z:{z-notice}
   │  └─ AgentSlot [organism·Stack] 방향:수직 gap:{space-s} sizing:Hug(최대 {stage-w}) 정렬:center
   │     ├─ AgentTipCard [molecule] (대기 {tip-delay} 넘으면 등장)
   │     ├─ AgentBubble [atom] (가장 최근에 일을 시작한 캐릭터의 진행 문구)
   │     └─ AgentStage [Cluster] 방향:수평 gap:{space-s} (캐릭터 최대 3명 나란히, 나머지는 상태 점)
   └─ TrailingColumn [organism·Stack] 방향:수직 gap:{float-gap} sizing:Hug 정렬:end
      ├─ ControlSlot [molecule·Stack] 방향:수직 gap:{space-xs} (Zoom · FitResults · MyLocation, 각 {hit-min})
      └─ ShellBudgetBadge [atom] sizing:Hug
```

- **패딩 ≥ gap (W8)**: OverlayFrame padding `{float-inset}` ≥ 슬롯 gap `{float-gap}`(둘 다 10px로 같음). 패널 안 padding `{space-m}` ≥ 카드 gap `{space-s}`.
- **순환 계약 없음 (W7)**: Hug 부모(SearchSlot) 안의 Fill 자식(SearchQueryField)은 가로 방향만 Fill이고 부모 가로는 Fixed(`{panel-w}`)라 순환하지 않는다.

**타이포 역할 (W9, W10)**: 장소 이름 = h3 · 답변 요약·이해 카드 문장 = body · 배지·출처 태그·시각 = annotation · 지난 질문 줄·보조 설명 = caption · 가이드 섹션 제목 = h2(GuideView 안에서만). display·h1은 쓰지 않는다(도구형 화면).
**줄수 정책 (W12)**: 장소 이름 1줄 말줄임 · 주소 1줄 · 답변 요약 4줄 후 "더 보기" · 지난 질문 1줄 · 추천 칩 문장 2줄 · 에코 칩 1줄.
**본문 줄길이 (W11)**: 패널 폭 자체가 `{measure-body}`(한글 38~42자) 이하가 되도록 `{panel-w}`를 정한다. GuideView 본문도 같은 상한.

---

## 4. 반응형 변형 (래더 390 / 768 / 1024 / 1280 / 1440)

| 존 | ~767 (좁음) | 768~1023 (중간) | 1024+ (넓음) |
|---|---|---|---|
| MapStage | 동일 (전체 화면) | 동일 | 동일 |
| SearchSlot | 위 전폭(가장자리 inset만). 에코 칩은 검색창 아래 대신 시트 맨 위로 옮김(지도를 덜 가리고, 결과를 읽는 자리에서 바로 보이게). 순서 1 | 왼쪽 위, 폭 `{panel-w-compact}`. 순서 1 | 왼쪽 위, 폭 `{panel-w}`. 순서 1 |
| ConversationSlot | **바텀시트**로 전환, 3단(살짝 `{sheet-peek}` · 절반 `{sheet-half}` · 전체). 순서 2 | 왼쪽 플로팅 패널, 폭 `{panel-w-compact}`. 순서 2 | 왼쪽 플로팅 패널, 폭 `{panel-w}`. 순서 2 |
| AgentSlot | 시트 윗가장자리에 한 줄로 붙음(작은 캐릭터 + 말풍선 한 줄, 시트와 함께 이동). 팁 카드는 시트가 "살짝"일 때만. 순서 3 | 아래 가운데(지도 영역 기준). 순서 3 | 아래 가운데. 순서 3 |
| ControlSlot | 오른쪽, 검색창 아래. 확대·축소 버튼은 숨김(두 손가락으로 대신), 결과 맞춤·내 위치만. 예산 배지는 숨기고 기록 패널 안에 표시. 순서 4 | 오른쪽 위. 순서 4 | 오른쪽 위. 순서 4 |
| NoticeSlot | 검색창 바로 아래 전폭 | 위 가운데 | 위 가운데 |
| PlacePeek | 마커 옆 대신 **시트를 "절반"으로 올리고 해당 카드로 스크롤**(작은 화면에서 떠 있는 카드가 지도를 가리지 않게) | 마커 옆 | 마커 옆 |
| GuideView | 시트를 "전체"로 올려서 표시 | 왼쪽 패널 자리 | 왼쪽 패널 자리 |

- **순서 재판단 (W15)**: 좁은 화면 DOM 순서 = Search → Conversation(시트) → Agent → Control. 결과를 읽는 동안 캐릭터가 시트 위로 가리지 않도록, 결과가 도착하면 캐릭터는 시트 가장자리의 작은 아바타로 줄어든다.
- **터치 대체 (W16)**: 넓은 화면의 "목록 카드에 마우스를 올리면 지도 마커 강조 + 경로 이탈선 표시"는 터치 기기에서 **카드를 누르면 선택**으로 대체(선택 시 같은 표시).

---

## 5. 상태 슬롯 (W19)

| 존 | 비었을 때 | 기다릴 때 | 실패할 때 |
|---|---|---|---|
| ConversationSlot | 질문 0개: SearchStarterCard | — | — |
| SearchUnderstoodCard | — | skeleton + 통역사 캐릭터 | AnswerErrorCard와 같은 형식(다시 시도) |
| RecommendSlot | 추천 0개: 질문 방식 팁 1줄 | skeleton 칩 1줄 | 팁 1줄로 대체(조용히) |
| AnswerCard | — | skeleton | 대체 답변 안내 + 다시 시도 |
| ResultsSheet | "못 찾았어요" + 범위 넓히기 칩 | skeleton 카드 3장 | 오류 카드, 지도·추천은 계속 표시(발주서 6절 7번) |
| HistoryTurnItem | 기록 0개면 목록 자체를 숨김 | — | 저장 실패 시 NoticeSlot 알림 |
| GuideView | — | GuideProgress(경과 시간·단계·n/10) + 기록원 캐릭터 | 오류 카드 + 비용이 청구되지 않았음을 명시 |
| AgentSlot | 턴 사이에는 숨김 | 캐릭터 + 문구 + (늦어지면) 팁 | 해당 캐릭터 `failed` 표정 |

---

## 6. 토큰 슬롯 (매핑 전)

| 슬롯 | 의미 | 매핑 예정 |
|---|---|---|
| `{float-gap}` | 슬롯 사이, 슬롯 안 모듈 사이 간격 | **10px (하린 지정)** |
| `{float-inset}` | 화면 가장자리에서 슬롯까지 | `{float-gap}`과 같게 제안 + 기기 안전 영역 |
| `{panel-w}` · `{panel-w-compact}` | 왼쪽 패널 폭 (넓음 / 중간) | 토큰 단계에서 결정. 한글 38~42자 상한 안 |
| `{stage-w}` · `{notice-w}` · `{peek-w}` | 캐릭터 무대 · 알림 · 마커 카드 최대 폭 | 토큰 단계 |
| `{sheet-peek}` · `{sheet-half}` | 바텀시트 단 높이 | `{sheet-half}` = 화면 높이의 36% (시안 실측: 떠 있는 모듈 합계 50% 이하가 되는 값) |
| `{hit-min}` | 최소 터치 영역 | 44px (HIG) |
| `{space-xs/s/m/l}` | 간격 4단계 (4px 격자) | 토큰 단계 |
| `{material-thick/regular/thin}` | 유리 재질 두께 | 토큰 단계 (HIG 재질 → 웹 값) |
| `{fs-h2/h3/body/annotation/caption}` | 글자 역할 | 토큰 단계 (iOS 텍스트 단계 → 웹) |
| `{measure-body}` | 본문 줄길이 | 한글 38~42자 |
| `{z-map} < {z-float} < {z-sheet} < {z-popover} < {z-notice}` | 겹침 순서 | 한 곳에서 관리 |
| `{tip-delay}` | 팁 카드가 뜨기까지 대기 | 토큰 단계 (제안: 8초 전후) |

---

## 7. 도면 심사 (audit-rubric W1~W22)

| 항목 | 판정 | 근거 |
|---|---|---|
| W1 컬럼 앵커 | 통과(재정의) | 슬롯 폭은 Fixed 토큰, 12컬럼은 기준선. W3에 선언 |
| W2 거터 | N/A | 지도 오버레이라 이미지 셀 없음 |
| W3 그리드 재정의 | 통과 | 2절 선언 |
| W4 공간 모델 | 통과 | hybrid 선언(패널 Fixed, 지도 Fill) |
| W5 고아 없음 | 통과 | 3절 트리에 모든 요소가 부모 아래 있음. 도면의 모든 존 = 트리의 노드 |
| W6 부모 소유 | 통과 | 간격 전부 gap/padding |
| W7 sizing 계약 | 통과 | 컨테이너마다 방향·sizing·gap 명시, 순환 없음 |
| W8 패딩 ≥ gap | 통과 | inset = gap(같음), 패널 padding `{space-m}` > 카드 gap `{space-s}` |
| W9 역할 폐쇄집합 | 통과 | h2/h3/body/annotation/caption만 |
| W10 위계 단조성 | 통과 | display·h1 없음, h2는 GuideView에서만 |
| W11 measure | 통과 | 패널 폭이 measure 상한 이하 |
| W12 줄수 정책 | 통과 | 3절 목록 |
| W13 래더 | 통과 | 390/768/1024/1280 |
| W14 존별 전수 | 통과 | 4절 표에 공란 없음 |
| W15 order 재판단 | 통과 | 좁은 화면 DOM 순서 명시, 캐릭터 축소 규칙 |
| W16 터치 대체 | 통과 | hover 강조 → 누르면 선택 |
| W17 단일 1차 행동 | 통과 | 보내기 버튼만 강조색, 유료 작업은 강등 |
| W18 순서 근거 | 통과 | 1절 과업 접근성 |
| W19 상태 슬롯 | 통과 | 5절 |
| W20 수직 리듬 (권장) | 통과 | 슬롯 사이 전부 `{float-gap}` 하나 |
| W21 토큰 순수성 (권장) | 통과 | 10px·44px는 매핑 예정 칸에만 기재 |
| W22 포화 균형 (권장) | 의도된 비대칭 | 왼쪽 패널이 무겁고 오른쪽은 조작 버튼뿐. 지도를 최대한 남기려는 의도(하린 요구) |

---

## 8. 계획서와 달라진 점

- 계획서 2-4절의 `[BL] 경로 요약` 슬롯은 없앴다. 경로 요약은 결과 머리줄(ResultsHeader) 안으로 넣었다. 떠 있는 모듈 수를 줄여 지도를 덜 가리기 위해서다.
- 발주서 3-1절 "상단 바(지금 무엇을 하는지 한 줄)"는 캐릭터 말풍선(AgentBubble)이 맡는다. 브랜드 표시는 두지 않는다(앱형 화면).
