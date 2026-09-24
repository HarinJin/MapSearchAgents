// 부품 대장. docs/frontend-build-spec.md 5절의 부품 목록을 부품이 만들어질 때마다 여기 등록한다.
// check:orphans 스크립트가 이 배열과 실제 파일을 대조한다.
//
// 담당별 항목은 registry.a.ts(부품공 A: foundation·shell·search·answer·history) ·
// registry.b.ts(부품공 B: results·place·guide) · registry.c.ts(부품공 C: map-layer·
// map-control·route·agent)에 각자 적어 두고, 여기서는 합치기만 한다(연결공 fe-assembler 몫).
//
// parent 칸은 MapScreen 조립 뒤(2차) 실제 구성으로 고쳤다: 'DeckSlot'·'DockSlot'·
// 'ControlSlot'·'UnderstoodSlot' 같은 와이어프레임 슬롯 이름은 실제 컴포넌트가 아니라
// MapScreen.tsx가 그 자리에 직접 놓은 것이라 parent를 'MapScreen'으로 고쳤다(예:
// ShellBudgetBadge·SearchDock·AgentStage·ResultsSwipeDeck·PlaceChosenCard 등). 반대로
// MapLayer*는 MapStage의 children으로 지도 컨텍스트 안에서만 동작하므로 parent를
// 'MapStage'로 그대로 뒀다 — JSX를 누가 작성했는지가 아니라 실제로 어디에 종속되는지 기준.

import { entriesA } from './registry.a'
import { entriesB } from './registry.b'
import { entriesC } from './registry.c'

export interface ComponentRegistryEntry {
  /** 부품 이름 (예: "ResultsSwipeDeck") */
  name: string
  /** 역할군 (예: "results", "place", "shell" ...) */
  group: string
  /** 부품 파일 경로 (src/ 기준 상대 경로) */
  file: string
  /** 부모 부품 이름 (최상위면 null) */
  parent: string | null
  /** 부모 안에서 차지하는 슬롯 이름 */
  slot: string | null
  /** 발주서(docs/frontend-build-spec.md) 상의 대응 요소 설명 */
  briefElement: string
  /** 담당 (A | B | C) */
  owner: 'A' | 'B' | 'C'
  /**
   * 비고 — 이 값이 있으면 scripts/checks/check-position.mjs의 "슬롯 부품 허용 목록"에 이
   * 부품이 자동으로 들어간다(수정 발주 2단계 8-b: "check-position 허용 목록은 대장 비고에서
   * 읽도록"). fixed/absolute + 픽셀 좌표를 이 부품이 왜 정상적으로 쓰는지 적는다.
   */
  positionNote?: string
}

export const componentRegistry: ComponentRegistryEntry[] = [...entriesA, ...entriesB, ...entriesC]
