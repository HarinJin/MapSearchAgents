// OpenFreeMap positron 스타일을 애플 지도 느낌으로 덮어쓴다. 발주서 5절 map-layer 항목 —
// "MapStage ... 로드 후 토큰의 지도 색으로 레이어 색을 덮어쓴다". 레이어 id는 2026-09-25에
// 실제 스타일(https://tiles.openfreemap.org/styles/positron)을 받아 실측한 값이다.
//
// 2026-09-25 검수 반려 반영:
// - "첫 그림에 영어+한국어 두 줄이 보였다가 바뀌는 깜빡임"을 없애려고, 지도를 그리기 전에
//   스타일 JSON을 fetch해서 이 파일의 규칙으로 통째로 고친 뒤 그 결과를 <Map mapStyle=...>에
//   객체로 넣는다(applyPatchesToJson, MapStage.tsx가 부른다). setPaintProperty로 "로드 후"
//   고치는 방식은 그 사이에 원본 스타일이 한 프레임이라도 그려질 수 있어 반려됐다.
// - 다만 라이트/다크 전환처럼 "이미 뜬 지도"의 색만 다시 입힐 때는 스타일을 통째로 다시
//   불러오면 타일이 깜빡이므로, 같은 규칙을 map.setPaintProperty로 실행하는
//   applyPatchesToMap도 그대로 둔다(MapStage.tsx가 테마 변경 감지 후 부른다).
// - 도로 번호 표지·POI 아이콘 숨김, 건물 fill만·줌 16 이상, 공항 활주로 색, 도로 이름
//   줌 14 이상 규칙 추가.
import { readCssVar } from './cssVar'

import type { Map as MaplibreMap, StyleSpecification } from 'maplibre-gl'

export const OPENFREEMAP_STYLE_URL = 'https://tiles.openfreemap.org/styles/positron'

export interface MapStyleTokens {
  water: string
  park: string
  land: string
  road: string
  roadMajor: string
  /** 큰길 테두리(casing) — color.separator를 그대로 옮긴 값(검수 지시). */
  roadMajorCasing: string
  building: string
  aeroway: string
  label: string
  labelHalo: string
}

/** fallback은 이름 있는 CSS 색만 쓴다(생 hex 금지, check:tokens 참조). */
export function readMapStyleTokens(): MapStyleTokens {
  return {
    water: readCssVar('--color-map-style-water', 'lightblue'),
    park: readCssVar('--color-map-style-park', 'honeydew'),
    land: readCssVar('--color-map-style-land', 'whitesmoke'),
    road: readCssVar('--color-map-style-road', 'white'),
    roadMajor: readCssVar('--color-map-style-road-major', 'white'),
    roadMajorCasing: readCssVar('--color-map-style-road-major-casing', 'darkgray'),
    building: readCssVar('--color-map-style-building', 'gainsboro'),
    aeroway: readCssVar('--color-map-style-aeroway', 'gainsboro'),
    label: readCssVar('--color-map-style-label', 'dimgray'),
    labelHalo: readCssVar('--color-map-style-label-halo', 'white'),
  }
}

/** 라벨은 name:ko를 먼저 쓰고 없으면 name(원어)으로 되돌아간다 — name:latin/name:nonlatin 두 줄 금지(검수 지시). */
const KOREAN_LABEL_EXPRESSION = ['coalesce', ['get', 'name:ko'], ['get', 'name']]

const LAND_FILL_LAYER_IDS = ['landcover_ice_shelf', 'landcover_glacier', 'landcover_wood', 'landuse_residential']

/** 큰길 바깥쪽 테두리(casing) — separator 색. */
const ROAD_MAJOR_CASING_IDS = [
  'tunnel_motorway_casing',
  'highway_major_casing',
  'highway_motorway_casing',
  'highway_motorway_bridge_casing',
]

/** 큰길 안쪽 선 + 저줌 단순화 선 — roadMajor 색. */
const ROAD_MAJOR_MAIN_IDS = [
  'tunnel_motorway_inner',
  'highway_major_inner',
  'highway_major_subtle',
  'highway_motorway_inner',
  'highway_motorway_subtle',
  'highway_motorway_bridge_inner',
]

const ROAD_REGULAR_LINE_IDS = ['highway_minor', 'highway_path', 'road_pier']

/** 도로 번호 표지(icon-image로 그려지는 방패 모양) — 검수 지시대로 완전히 숨긴다. */
const SHIELD_LAYER_IDS = ['highway-shield-non-us', 'highway-shield-us-interstate', 'road_shield_us']

/** 도로 이름 라벨 — 줌 14 이상에서만(검수 지시). */
const ROAD_NAME_LAYER_IDS = ['highway-name-path', 'highway-name-minor', 'highway-name-major']

const BUILDING_MIN_ZOOM = 16

interface LayerLike {
  id: string
  type: string
  'source-layer'?: string
  minzoom?: number
  maxzoom?: number
  layout?: Record<string, unknown>
  paint?: Record<string, unknown>
}

interface LayerPatch {
  match: (layer: LayerLike) => boolean
  paint?: (t: MapStyleTokens) => Record<string, unknown>
  layout?: (t: MapStyleTokens) => Record<string, unknown>
  minzoom?: number
}

const PATCHES: LayerPatch[] = [
  { match: (l) => l.id === 'background', paint: (t) => ({ 'background-color': t.land }) },
  { match: (l) => (l.id === 'water' || l['source-layer'] === 'water') && l.type === 'fill', paint: (t) => ({ 'fill-color': t.water }) },
  {
    match: (l) => (l.id === 'waterway' || l['source-layer'] === 'waterway') && l.type === 'line',
    paint: (t) => ({ 'line-color': t.water }),
  },
  { match: (l) => l.id === 'park' || l['source-layer'] === 'park', paint: (t) => ({ 'fill-color': t.park }) },
  {
    match: (l) => l.type === 'fill' && (LAND_FILL_LAYER_IDS.includes(l.id) || l['source-layer'] === 'landcover' || l['source-layer'] === 'landuse'),
    paint: (t) => ({ 'fill-color': t.land }),
  },
  {
    match: (l) => l.type === 'fill' && l['source-layer'] === 'aeroway',
    paint: (t) => ({ 'fill-color': t.aeroway }),
  },
  {
    // 검증 중 재현: fill만 고치면 활주로·유도로의 line 층(원본 스타일은 흰 선으로 그림)이
    // 그대로 남아 공항 위에 굵은 흰 막대로 보인다(김포·서울공항). area와 같은 aeroway 색으로
    // 맞추고, 원본보다 가늘게(1px) 그려 막대처럼 도드라지지 않게 한다.
    match: (l) => l.type === 'line' && l['source-layer'] === 'aeroway',
    paint: (t) => ({ 'line-color': t.aeroway, 'line-width': 1 }),
  },
  {
    // 건물은 fill만(테두리를 채움색과 같게 만들어 line-opacity 0과 같은 효과), 줌 16 이상에서만.
    match: (l) => l.id === 'building' || l['source-layer'] === 'building',
    paint: (t) => ({ 'fill-color': t.building, 'fill-outline-color': t.building }),
    minzoom: BUILDING_MIN_ZOOM,
  },
  { match: (l) => ROAD_MAJOR_CASING_IDS.includes(l.id), paint: (t) => ({ 'line-color': t.roadMajorCasing }) },
  { match: (l) => ROAD_MAJOR_MAIN_IDS.includes(l.id), paint: (t) => ({ 'line-color': t.roadMajor }) },
  { match: (l) => ROAD_REGULAR_LINE_IDS.includes(l.id) && l.type === 'line', paint: (t) => ({ 'line-color': t.road }) },
  { match: (l) => l.id === 'road_area_pier', paint: (t) => ({ 'fill-color': t.road }) },
  { match: (l) => SHIELD_LAYER_IDS.includes(l.id), layout: () => ({ visibility: 'none' }) },
  { match: (l) => ROAD_NAME_LAYER_IDS.includes(l.id), minzoom: 14 },
  {
    match: (l) => l.type === 'symbol' && !!l.layout && 'text-field' in l.layout,
    layout: () => ({ 'text-field': KOREAN_LABEL_EXPRESSION }),
    paint: (t) => ({ 'text-color': t.label, 'text-halo-color': t.labelHalo }),
  },
  {
    // 도로 번호 표지는 위에서 이미 숨겼고(visibility none), 그 밖의 symbol 아이콘(도시 라벨
    // 앞 작은 점, 공항 아이콘 등)은 과하다는 지적대로 지운다 — 글자만 남긴다.
    match: (l) => l.type === 'symbol' && !!l.layout && 'icon-image' in l.layout && !SHIELD_LAYER_IDS.includes(l.id),
    paint: () => ({ 'icon-opacity': 0 }),
  },
]

/** 스타일 JSON을 fetch한 직후, 지도가 뜨기 전에 통째로 고친다(첫 그림부터 정확한 색·라벨). */
export function applyPatchesToJson(style: StyleSpecification, tokens: MapStyleTokens): StyleSpecification {
  const layers = (style.layers as LayerLike[]).map((layer) => {
    let next: LayerLike = layer
    let touched = false
    for (const patch of PATCHES) {
      if (!patch.match(layer)) continue
      if (!touched) {
        next = { ...layer }
        touched = true
      }
      if (patch.paint) next.paint = { ...next.paint, ...patch.paint(tokens) }
      if (patch.layout) next.layout = { ...next.layout, ...patch.layout(tokens) }
      if (patch.minzoom != null) next.minzoom = patch.minzoom
    }
    return next
  })
  return { ...style, layers: layers as StyleSpecification['layers'] }
}

/**
 * fetch → 규칙 적용까지 한 번에. MapStage가 지도를 그리기 전에 기다렸다가 결과를 mapStyle에 넣는다.
 * 토큰은 네트워크 fetch가 끝난 뒤에 읽는다(기본 매개변수로 즉시 읽지 않음) — 앱 루트가 테마를
 * (다크/라이트) useEffect에서 정하는 구조라면, React는 자식(MapStage)의 이펙트를 조상보다
 * 먼저 돌리므로 그 순간엔 아직 테마가 안 정해졌을 수 있다. fetch에는 최소 수십 ms가 걸려
 * 그 사이 조상의 이펙트가 끝날 시간을 번다.
 */
export async function loadAppleMapStyle(tokensOverride?: MapStyleTokens): Promise<StyleSpecification> {
  const res = await fetch(OPENFREEMAP_STYLE_URL)
  const raw = (await res.json()) as StyleSpecification
  return applyPatchesToJson(raw, tokensOverride ?? readMapStyleTokens())
}

/** 이미 뜬 지도의 색만 다시 입힌다(라이트/다크 전환 등) — 스타일을 다시 불러오지 않아 타일이 안 깜빡인다. */
export function applyPatchesToMap(map: MaplibreMap, tokens: MapStyleTokens = readMapStyleTokens()): void {
  const style = map.getStyle() as StyleSpecification | undefined
  const layers = (style?.layers ?? []) as LayerLike[]

  for (const layer of layers) {
    for (const patch of PATCHES) {
      if (!patch.match(layer)) continue
      try {
        if (patch.paint) {
          for (const [k, v] of Object.entries(patch.paint(tokens))) map.setPaintProperty(layer.id, k, v)
        }
        if (patch.layout) {
          for (const [k, v] of Object.entries(patch.layout(tokens))) map.setLayoutProperty(layer.id, k, v)
        }
        if (patch.minzoom != null) {
          const existing = map.getLayer(layer.id)
          map.setLayerZoomRange(layer.id, patch.minzoom, existing?.maxzoom ?? 24)
        }
      } catch {
        // 실측 이후 스타일이 바뀌어 레이어가 없어졌거나 속성이 안 맞으면 그 레이어만 건너뛴다.
      }
    }
  }
}
