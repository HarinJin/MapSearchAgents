// OpenFreeMap positron 스타일을 애플 지도 느낌으로 덮어쓴다. 발주서 5절 map-layer 항목 —
// "MapStage ... 로드 후 토큰의 지도 색(물·공원·땅·길·큰길·건물·라벨·라벨 테두리)으로 레이어
// 색을 덮어쓴다(setPaintProperty)". 레이어 id는 2026-09-25에 실제 스타일
// (https://tiles.openfreemap.org/styles/positron)을 받아 실측한 값이다. 스타일이 나중에
// 바뀌어도 화면이 죽지 않도록 source-layer 기준 보정도 함께 시도한다.
import { readCssVar } from './cssVar'

import type { Map as MaplibreMap, StyleSpecification } from 'maplibre-gl'

export interface MapStyleTokens {
  water: string
  park: string
  land: string
  road: string
  roadMajor: string
  building: string
  label: string
  labelHalo: string
}

/** fallback은 이름 있는 CSS 색만 쓴다(생 hex 금지, check:tokens 참조). */
export function readMapStyleTokens(): MapStyleTokens {
  return {
    water: readCssVar('--color-map-style-water', 'lightblue'),
    park: readCssVar('--color-map-style-park', 'honeydew'),
    land: readCssVar('--color-map-style-land', 'floralwhite'),
    road: readCssVar('--color-map-style-road', 'white'),
    roadMajor: readCssVar('--color-map-style-road-major', 'wheat'),
    building: readCssVar('--color-map-style-building', 'gainsboro'),
    label: readCssVar('--color-map-style-label', 'dimgray'),
    labelHalo: readCssVar('--color-map-style-label-halo', 'white'),
  }
}

const LAND_FILL_LAYER_IDS = ['landcover_ice_shelf', 'landcover_glacier', 'landcover_wood', 'landuse_residential']

const ROAD_MAJOR_LAYER_IDS = [
  'tunnel_motorway_casing',
  'tunnel_motorway_inner',
  'highway_major_casing',
  'highway_major_inner',
  'highway_major_subtle',
  'highway_motorway_casing',
  'highway_motorway_inner',
  'highway_motorway_subtle',
  'highway_motorway_bridge_casing',
  'highway_motorway_bridge_inner',
]

const ROAD_LAYER_IDS = ['highway_minor', 'highway_path', 'road_pier', 'road_area_pier']

/** 라벨은 name:ko를 먼저 쓰고 없으면 name(원어)으로 되돌아간다(발주서 5절). */
const KOREAN_LABEL_EXPRESSION = ['coalesce', ['get', 'name:ko'], ['get', 'name']]

interface LayerLike {
  id: string
  type: string
  'source-layer'?: string
  layout?: Record<string, unknown>
  paint?: Record<string, unknown>
}

/** 스타일 로드 뒤 한 번 부른다. 알려진 레이어가 없으면 조용히 건너뛴다(스타일이 바뀌어도 안 죽음). */
export function applyAppleMapStyle(map: MaplibreMap, tokens: MapStyleTokens = readMapStyleTokens()): void {
  const style = map.getStyle() as StyleSpecification | undefined
  const layers = (style?.layers ?? []) as LayerLike[]

  for (const layer of layers) {
    const id = layer.id
    const sourceLayer = layer['source-layer']
    try {
      if (id === 'background') {
        map.setPaintProperty(id, 'background-color', tokens.land)
        continue
      }
      if (id === 'park' || sourceLayer === 'park') {
        map.setPaintProperty(id, 'fill-color', tokens.park)
        continue
      }
      if (id === 'water' || sourceLayer === 'water') {
        map.setPaintProperty(id, 'fill-color', tokens.water)
        continue
      }
      if (id === 'waterway' || sourceLayer === 'waterway' || sourceLayer === 'water_name') {
        if (layer.type === 'line') map.setPaintProperty(id, 'line-color', tokens.water)
        continue
      }
      if (LAND_FILL_LAYER_IDS.includes(id) || sourceLayer === 'landcover' || sourceLayer === 'landuse') {
        map.setPaintProperty(id, 'fill-color', tokens.land)
        continue
      }
      if (id === 'building' || sourceLayer === 'building') {
        map.setPaintProperty(id, 'fill-color', tokens.building)
        continue
      }
      if (ROAD_MAJOR_LAYER_IDS.includes(id)) {
        if (layer.type === 'line') map.setPaintProperty(id, 'line-color', tokens.roadMajor)
        else if (layer.type === 'fill') map.setPaintProperty(id, 'fill-color', tokens.roadMajor)
        continue
      }
      if (ROAD_LAYER_IDS.includes(id)) {
        if (layer.type === 'line') map.setPaintProperty(id, 'line-color', tokens.road)
        else if (layer.type === 'fill') map.setPaintProperty(id, 'fill-color', tokens.road)
        continue
      }
      if (layer.type === 'symbol') {
        if (layer.layout && 'text-field' in layer.layout) {
          map.setLayoutProperty(id, 'text-field', KOREAN_LABEL_EXPRESSION)
        }
        if (layer.paint && 'text-color' in layer.paint) {
          map.setPaintProperty(id, 'text-color', tokens.label)
        }
        if (layer.paint && 'text-halo-color' in layer.paint) {
          map.setPaintProperty(id, 'text-halo-color', tokens.labelHalo)
        }
      }
    } catch {
      // 실측 이후 스타일이 바뀌어 레이어가 없어졌거나 속성이 안 맞으면 그 레이어만 건너뛴다.
    }
  }
}
