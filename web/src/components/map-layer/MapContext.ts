// MapStage가 만든 지도 인스턴스를 map-control 부품(같은 부품공 C 담당)에 내보내는 통로.
// docs/frontend-build-spec.md 5절 map-layer 항목 "지도 조작 부품이 쓸 수 있게 지도 인스턴스를
// context나 ref로 내보낸다"에 대응한다. 서버·전역 가게가 아니라 지도 엔진 인스턴스 하나만
// 공유하는 것이라 "부품은 props로만 데이터를 받는다" 규칙과 부딪히지 않는다(발주서 5절 단서).
import { createContext, useContext } from 'react'

import type { Map as MaplibreMap } from 'maplibre-gl'

export const MapInstanceContext = createContext<MaplibreMap | null>(null)

/** map-control 부품이 지도 인스턴스를 얻을 때 쓴다. MapStage 밖에서 부르면 null. */
export function useMapInstance(): MaplibreMap | null {
  return useContext(MapInstanceContext)
}
