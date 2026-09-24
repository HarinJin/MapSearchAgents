// 지도 바탕(발주서 5절 map-layer). react-map-gl/maplibre + OpenFreeMap(키 없음, positron 스타일).
// 로드 뒤 애플 지도 느낌으로 8개 지도 색을 덮어쓰고(mapStyle.ts), 라벨은 name:ko를 먼저 쓴다.
// 지도 좌표 기준 부품(MapLayer*)은 children으로 넣는다 — Marker/Source/Layer는 이 <Map> 안에서만
// 동작한다. map-control 부품은 MapContext로 지도 인스턴스를 받아 이 밖에서도 조작할 수 있다.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { AttributionControl, Map as MapGL } from 'react-map-gl/maplibre'

import { cn } from '@/lib/utils'

import { MapInstanceContext } from './MapContext'
import { applyAppleMapStyle } from './mapStyle'

import type { LatLng } from '@/lib/geo'
import type { MapLayerMouseEvent, MapRef } from 'react-map-gl/maplibre'

/** OpenFreeMap은 키가 필요 없다(하린 결정 2026-09-25). positron을 애플 지도 느낌으로 덮어쓴다. */
const OPENFREEMAP_STYLE_URL = 'https://tiles.openfreemap.org/styles/positron'

/** 대한민국 대략 중심 — focus/fitPoints가 아직 없을 때만 쓰는 첫 화면 기본값. */
const DEFAULT_VIEW = { longitude: 127.0276, latitude: 37.4979, zoom: 11 }

export interface MapStageFocus {
  lat: number
  lng: number
  /** 생략하면 지금 확대 수준을 유지한다. */
  zoom?: number
}

export interface MapStagePadding {
  top?: number
  right?: number
  bottom?: number
  left?: number
}

export interface MapStageProps {
  /** 지도 좌표 기준 부품들(MapLayerAnchorPin 등). react-map-gl <Map> 안에서만 동작한다. */
  children?: React.ReactNode
  /** 뒤에 온 것이 앞의 것을 덮는 지도 이동 우선순위는 부르는 쪽(화면 조립)이 정한다 — 여기는 받은 focus로 flyTo만 한다. */
  focus?: MapStageFocus | null
  /** 결과 전체를 화면에 넣고 싶을 때(장소·경로선 좌표). */
  fitPoints?: LatLng[] | null
  onMapClick?: (lngLat: LatLng) => void
  /** 떠 있는 모듈이 가리는 만큼 안쪽 여백 — flyTo/fitBounds에 그대로 넘긴다. */
  padding?: MapStagePadding
  dark?: boolean
  className?: string
  /**
   * map-control 부품은 ControlSlot(발주서 4절)에서 MapStage의 형제로 놓인다 — React
   * context는 형제로는 못 흐르므로, MapStage 혼자서는 그 부품들에게 인스턴스를 못 준다.
   * 그래서 화면 조립(MapScreen)이 이 콜백으로 인스턴스를 받아 자기가 소유한
   * `<MapInstanceContext.Provider>`로 MapStage와 ControlSlot을 함께 감싸야 한다.
   * (MapStage 안의 children — MapLayer* — 에게는 내부 Provider로 이미 넘겨주고 있다.)
   */
  onMapReady?: (map: maplibregl.Map | null) => void
}

export function MapStage({ children, focus, fitPoints, onMapClick, padding, dark = false, className, onMapReady }: MapStageProps) {
  const mapRef = useRef<MapRef | null>(null)
  const [mapInstance, setMapInstance] = useState<maplibregl.Map | null>(null)

  const handleLoad = useCallback(() => {
    const map = mapRef.current?.getMap()
    if (!map) return
    applyAppleMapStyle(map)
    setMapInstance(map)
    onMapReady?.(map)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => () => onMapReady?.(null), [onMapReady])

  // 라이트/다크 전환은 CSS 변수가 이미 바뀐 뒤 dark prop만 다시 읽어 재적용을 트리거한다.
  useEffect(() => {
    if (mapInstance) applyAppleMapStyle(mapInstance)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapInstance, dark])

  useEffect(() => {
    if (!mapInstance || !focus) return
    mapInstance.flyTo({
      center: [focus.lng, focus.lat],
      zoom: focus.zoom ?? mapInstance.getZoom(),
      padding: {
        top: padding?.top ?? 0,
        right: padding?.right ?? 0,
        bottom: padding?.bottom ?? 0,
        left: padding?.left ?? 0,
      },
      duration: 900,
      essential: true,
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapInstance, focus?.lat, focus?.lng, focus?.zoom])

  useEffect(() => {
    if (!mapInstance || !fitPoints || fitPoints.length === 0) return
    const bounds = fitPoints.reduce(
      (b, p) => b.extend([p.lng, p.lat]),
      new maplibregl.LngLatBounds([fitPoints[0].lng, fitPoints[0].lat], [fitPoints[0].lng, fitPoints[0].lat]),
    )
    mapInstance.fitBounds(bounds, {
      padding: {
        top: (padding?.top ?? 0) + 40,
        right: (padding?.right ?? 0) + 40,
        bottom: (padding?.bottom ?? 0) + 40,
        left: (padding?.left ?? 0) + 40,
      },
      duration: 900,
      maxZoom: 16,
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapInstance, fitPoints])

  const handleClick = useCallback(
    (e: MapLayerMouseEvent) => {
      onMapClick?.({ lat: e.lngLat.lat, lng: e.lngLat.lng })
    },
    [onMapClick],
  )

  const initialViewState = useMemo(
    () => ({
      longitude: focus?.lng ?? DEFAULT_VIEW.longitude,
      latitude: focus?.lat ?? DEFAULT_VIEW.latitude,
      zoom: focus?.zoom ?? DEFAULT_VIEW.zoom,
    }),
    // 최초 1회만 쓴다 — 이후 이동은 focus/fitPoints effect의 flyTo/fitBounds가 맡는다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )

  return (
    // react-map-gl의 <Map>은 className을 받지 않는다(2026-09-25 확인, 타입에 없음) — 배경·클래스는
    // 감싸는 div에 두고, <Map> 자신은 style(절대 위치)만 받는다.
    <div className={cn('absolute inset-0 bg-[var(--color-map-style-land)]', className)}>
      <MapGL
        ref={mapRef}
        mapStyle={OPENFREEMAP_STYLE_URL}
        initialViewState={initialViewState}
        onLoad={handleLoad}
        onClick={handleClick}
        attributionControl={false}
        style={{ position: 'absolute', inset: 0 }}
      >
        <AttributionControl compact customAttribution="OpenFreeMap · © OpenStreetMap 기여자" />
        <MapInstanceContext.Provider value={mapInstance}>{children}</MapInstanceContext.Provider>
      </MapGL>
    </div>
  )
}
