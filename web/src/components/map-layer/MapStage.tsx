// 지도 바탕(발주서 5절 map-layer). react-map-gl/maplibre + OpenFreeMap(키 없음, positron 스타일).
// 지도 좌표 기준 부품(MapLayer*)은 children으로 넣는다 — Marker/Source/Layer는 이 <Map> 안에서만
// 동작한다. map-control 부품은 MapContext로 지도 인스턴스를 받아 이 밖에서도 조작할 수 있다.
//
// 2026-09-25 검수 반려 반영:
// - "첫 그림에 영어+한국어 두 줄이 보였다가 바뀌는 깜빡임" → 지도를 그리기 전에 스타일 JSON을
//   fetch해 고친 뒤(mapStyle.ts loadAppleMapStyle) 그 객체를 <Map mapStyle=...>에 넣는다.
//   fetch가 끝나기 전에는 지도를 그리지 않고 땅색 배경만 보여준다(깜빡일 원본 스타일이 아예 없음).
// - 테마 전환: dark prop과 무관하게 prefers-color-scheme 변화·html의 data-theme/class 변화를
//   스스로 감지해 지도 색만 다시 입힌다(스타일을 다시 안 불러와 타일이 안 깜빡인다).
// - 지도 이동(flyTo/fitBounds) 길이는 motion.duration.long 토큰에서 읽고, 동작 줄이기
//   (prefers-reduced-motion)면 0으로 둔다(검수 지시 7번).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { AttributionControl, Map as MapGL } from 'react-map-gl/maplibre'

import { tokens } from '@/tokens/tokens'
import { cn } from '@/lib/utils'

import { readMotionDurationMs } from './cssVar'
import { MapInstanceContext } from './MapContext'
import { applyPatchesToMap, loadAppleMapStyle, readMapStyleTokens } from './mapStyle'

import type { LatLng } from '@/lib/geo'
import type { MapLayerMouseEvent, MapRef } from 'react-map-gl/maplibre'
import type { StyleSpecification } from 'maplibre-gl'

/** 대한민국 대략 중심 — focus/fitPoints가 아직 없을 때만 쓰는 첫 화면 기본값. */
const DEFAULT_VIEW = { longitude: 127.0276, latitude: 37.4979, zoom: 11 }

/** 지도 이동(flyTo/fitBounds) 길이. "지도 이동"은 이 토큰의 명시된 용례다(tokens.ts 참조). */
const MOVE_DURATION_MS = String(tokens.motion.duration.long.value)
/** 잠깐 떠 있는 것을 피해 결과에 맞출 때 최소한 남겨 둘 칸(px) — 이보다 좁으면 마커가 한 점으로 뭉친다. */
const FIT_MIN_FREE_PX = 220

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
  /** 늘 떠 있는 모듈(목록창·명령창·조작 열)이 가리는 만큼 안쪽 여백 — 지도에 한 번 걸어 둔다(setPadding). */
  padding?: MapStagePadding
  /**
   * 잠깐만 떠 있는 것(답변 전 작업 무대 등)이 가리는 여백 — "결과에 맞추는 그 순간"에만 fitBounds에
   * 더한다. 지도에 걸어 두지 않으므로 그것이 사라져도 지도가 움찔 옮겨 가지 않는다. 바뀌어도
   * 다시 맞추지 않는다(맞출 때 읽기만 한다).
   */
  fitObstaclePadding?: MapStagePadding
  /**
   * 선택 사항. MapStage는 이제 prefers-color-scheme·data-theme 변화를 스스로 감지해 지도
   * 색을 다시 입히므로 보통은 안 줘도 된다. 스토리·시험처럼 자동 감지가 안 통하는 곳(예:
   * html 루트가 아니라 안쪽 요소에만 data-theme를 준 경우)에서 강제로 다시 입히고 싶을 때만 쓴다.
   */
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

export function MapStage({ children, focus, fitPoints, onMapClick, padding, fitObstaclePadding, dark, className, onMapReady }: MapStageProps) {
  const mapRef = useRef<MapRef | null>(null)
  const obstacleRef = useRef<MapStagePadding | undefined>(fitObstaclePadding)
  obstacleRef.current = fitObstaclePadding
  const [mapInstance, setMapInstance] = useState<maplibregl.Map | null>(null)
  const [styleSpec, setStyleSpec] = useState<StyleSpecification | null>(null)

  // 지도를 그리기 전에 스타일을 통째로 고쳐 둔다 — 원본 스타일이 화면에 한 프레임도 안 뜬다.
  useEffect(() => {
    let cancelled = false
    loadAppleMapStyle().then((spec) => {
      if (!cancelled) setStyleSpec(spec)
    })
    return () => {
      cancelled = true
    }
  }, [])

  const handleLoad = useCallback(() => {
    const map = mapRef.current?.getMap()
    if (!map) return
    setMapInstance(map)
    onMapReady?.(map)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => () => onMapReady?.(null), [onMapReady])

  // 테마 전환 자가 감지: OS 설정(prefers-color-scheme)과 html의 data-theme/class 속성 변화를
  // 둘 다 지켜보다가, 둘 중 하나라도 바뀌면 색만 다시 입힌다(스타일을 다시 안 불러온다).
  //
  // 검증 중 재현한 버그: loadAppleMapStyle()이 지도가 뜨기 전에 미리 스타일 JSON을 fetch해
  // 색을 입히는데(위 82행), 그 시점의 data-theme가 아직 안 붙어 있으면(예: 문서가 만들어진
  // 직후 data-theme를 뒤늦게 붙이는 자리 — __preview.html의 테마 강제, 또는 OS 설정이 막
  // 바뀐 직후) prefers-color-scheme만 보고 잘못된 색을 굳혀 버린다. 그 뒤로는 "바뀔 때"만
  // 다시 입혔지, mapInstance가 막 준비된 시점에 "지금 값 기준으로 한 번 확인"을 안 했다.
  // 그래서 처음 뜰 때만 어긋난 채로 남았다 — mapInstance가 생기자마자 한 번 확인해서 고친다.
  useEffect(() => {
    if (!mapInstance) return
    const reapply = () => applyPatchesToMap(mapInstance, readMapStyleTokens())
    reapply()
    const mql = window.matchMedia('(prefers-color-scheme: dark)')
    mql.addEventListener('change', reapply)
    const observer = new MutationObserver(reapply)
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] })
    return () => {
      mql.removeEventListener('change', reapply)
      observer.disconnect()
    }
  }, [mapInstance])

  // dark prop이 명시적으로 바뀌면(주로 스토리·시험용) 강제로 한 번 더 입힌다.
  useEffect(() => {
    if (mapInstance && dark !== undefined) applyPatchesToMap(mapInstance, readMapStyleTokens())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapInstance, dark])

  useEffect(() => {
    if (!mapInstance || !focus) return
    // padding은 아래 setPadding 효과가 지도에 한 번 걸어 둔 값을 그대로 쓴다(여기서 또 넘기지 않는다).
    mapInstance.flyTo({
      center: [focus.lng, focus.lat],
      zoom: focus.zoom ?? mapInstance.getZoom(),
      duration: readMotionDurationMs(MOVE_DURATION_MS),
      essential: true,
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapInstance, focus?.lat, focus?.lng, focus?.zoom])

  // 수정 발주 2단계 검증에서 재현: padding을 의존값에서 뺐더니(예전 comment) fitPoints가
  // 바뀐 "그 순간"의 padding(떠 있는 모듈이 ResizeObserver로 아직 못 잰 값, 대개 더 작음)으로
  // 딱 한 번만 fitBounds가 실행되어, 카드 뭉치 크기가 한 프레임 뒤늦게 반영되면서 마커 일부가
  // 카드 밑에 가려진 채로 남았다. padding 숫자(top/right/bottom/left)를 의존값에 넣어, 같은
  // 결과(fitPoints)에 대해 padding이 나중에 더 정확해지면 다시 맞춘다 — 이미 사용자가 지도를
  // 옮겼어도 "전체 보기"의 취지(결과가 안 가려지게)가 더 중요하다고 판단했다(MapControlFitResults로
  // 언제든 다시 맞출 수 있다).
  // 떠 있는 모듈 여백은 지도 자체에 한 번만 건다(setPadding). MapLibre는 flyTo/easeTo에 넘긴
  // padding을 지도에 남겨 두고, fitBounds는 그 남은 padding에 자기 padding을 더한다 — 그래서
  // 이동마다 padding을 따로 넘기면 여백이 두 번 쌓여 결과가 목록창 뒤로 밀렸다(감독 확인
  // 2026-09-25). 이제 모든 이동(flyTo·fitBounds·easeTo)은 이 값 위에서 움직인다.
  useEffect(() => {
    if (!mapInstance) return
    mapInstance.setPadding({
      top: padding?.top ?? 0,
      right: padding?.right ?? 0,
      bottom: padding?.bottom ?? 0,
      left: padding?.left ?? 0,
    })
  }, [mapInstance, padding?.top, padding?.right, padding?.bottom, padding?.left])

  useEffect(() => {
    if (!mapInstance || !fitPoints || fitPoints.length === 0) return
    const bounds = fitPoints.reduce(
      (b, p) => b.extend([p.lng, p.lat]),
      new maplibregl.LngLatBounds([fitPoints[0].lng, fitPoints[0].lat], [fitPoints[0].lng, fitPoints[0].lat]),
    )
    // 위 setPadding 값에 결과 둘레 숨 쉴 틈(40)과, 지금 잠깐 떠 있는 것의 여백만 더한다.
    // (fitBounds의 padding은 지도에 남지 않는다 — MapLibre _fitInternal이 지운다.)
    // 잠깐 떠 있는 것이 너무 커서 남는 칸이 모자라면(여백 합이 화면보다 크면 MapLibre가 맞추기를
    // 포기하고 첫 화면 그대로 둔다 — 검증 중 재현) 결과가 들어갈 최소 칸(FIT_MIN_FREE_PX)을 남기도록 줄인다.
    const raw = obstacleRef.current
    const container = mapInstance.getContainer()
    const freeH = container.clientHeight - (padding?.top ?? 0) - (padding?.bottom ?? 0) - 80
    const freeW = container.clientWidth - (padding?.left ?? 0) - (padding?.right ?? 0) - 80
    const cap = (v: number | undefined, free: number) => Math.max(0, Math.min(v ?? 0, free - FIT_MIN_FREE_PX))
    const extra = raw
      ? { top: cap(raw.top, freeH), bottom: cap(raw.bottom, freeH - cap(raw.top, freeH)), left: cap(raw.left, freeW), right: cap(raw.right, freeW - cap(raw.left, freeW)) }
      : undefined
    mapInstance.fitBounds(bounds, {
      padding: { top: 40 + (extra?.top ?? 0), right: 40 + (extra?.right ?? 0), bottom: 40 + (extra?.bottom ?? 0), left: 40 + (extra?.left ?? 0) },
      duration: readMotionDurationMs(MOVE_DURATION_MS),
      maxZoom: 16,
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapInstance, fitPoints, padding?.top, padding?.right, padding?.bottom, padding?.left])

  const handleClick = useCallback(
    (e: MapLayerMouseEvent) => {
      // 마커(DOM 요소)를 누른 클릭도 지도 클릭으로 올라온다 — 빈 지도를 누른 것만 알린다.
      const target = e.originalEvent?.target as HTMLElement | null
      if (target?.closest?.('.maplibregl-marker')) return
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
    // react-map-gl의 <Map>은 className을 받지 않는다 — 배경·클래스는 감싸는 div에 두고,
    // <Map> 자신은 style(절대 위치)만 받는다. styleSpec이 아직 없으면(fetch 중) 땅색 배경만
    // 보여주고 지도를 그리지 않는다(원본 스타일이 잠깐이라도 뜨는 것을 막는다).
    <div className={cn('absolute inset-0 bg-[var(--color-map-style-land)]', className)}>
      {styleSpec ? (
        <MapGL
          ref={mapRef}
          mapStyle={styleSpec}
          initialViewState={initialViewState}
          onLoad={handleLoad}
          onClick={handleClick}
          attributionControl={false}
          style={{ position: 'absolute', inset: 0 }}
        >
          <AttributionControl compact customAttribution="OpenFreeMap · © OpenStreetMap 기여자" />
          <MapInstanceContext.Provider value={mapInstance}>{children}</MapInstanceContext.Provider>
        </MapGL>
      ) : null}
    </div>
  )
}
