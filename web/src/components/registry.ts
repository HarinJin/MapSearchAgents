// 부품 대장. docs/frontend-build-spec.md 5절의 부품 목록을 부품이 만들어질 때마다 여기 등록한다.
// check:orphans 스크립트가 이 배열과 실제 파일을 대조한다.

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
}

export const componentRegistry: ComponentRegistryEntry[] = []
