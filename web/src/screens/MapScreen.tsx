// 지도 화면 조립. docs/frontend-build-spec.md 4절 배치 + docs/wireframe-2026-09-24.md 0·3·5절
// 동작 + web/wireframes/map-shell.html의 실제 조작을 부품(components/*)으로 그대로 잇는다.
// 이 파일은 서버·목을 직접 부르지 않는다(lib/api/client.ts가 고른 client는 store가 쓴다) —
// 여기서는 store 두 개(turnStore·resultsStore)와 부품을 엮는 배선만 한다.
//
// 수정 발주 2단계(감독 지적) 반영: 지도 여백은 떠 있는 모듈의 실측 크기로 계산하고,
// 마커 묶음은 화면 픽셀 기준으로 줌마다 다시 계산하며, 자가 점검은 실제 그려진 DOM을 센다.

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { AnimatePresence, motion, useAnimate } from 'motion/react'

import { getMockFlowFromUrl, getMockSpeedFromUrl } from '@/lib/api/client'
import { getReviews } from '@/lib/api/reviewsClient'
import { computeFitContentPoints, groupByProximity, groupByScreenProximity } from '@/lib/geo'
import { attachRouteDeviation } from '@/lib/geo'
import { computeDistributionContext, formatPlaceDistance, formatRelativeTime } from '@/lib/format'
import {
  addHistoryEntry,
  getHistoryEntry,
  listHistoryEntries,
  toggleFavorite as toggleHistoryFavorite,
} from '@/lib/history'
import {
  checkGuideOpened,
  checkRequiredPlaceFields,
  checkResultCounts,
  checkRouteRendered,
  computeDisplayCoverage,
  extractPresentFields,
  resolveAnchorWithFallback,
  runHitTestCheck,
  runSelfCheckReport,
  toClientCheck,
  useErrorLogStore,
} from '@/lib/self-check'
import { useResultsStore } from '@/lib/store/resultsStore'
import { useTurnStore } from '@/lib/store/turnStore'

import { AgentStage } from '@/components/agent/AgentStage'
import { AgentTipCard } from '@/components/agent/AgentTipCard'
import { AgentWorkStage } from '@/components/agent/AgentWorkStage'
import { AnswerErrorCard } from '@/components/answer/AnswerErrorCard'
import { AnswerSheet } from '@/components/answer/AnswerSheet'
import { Button } from '@/components/foundation/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/foundation/dialog'
import { ScrollArea } from '@/components/foundation/scroll-area'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/foundation/sheet'
import { GuideCostConfirm } from '@/components/guide/GuideCostConfirm'
import { GuideProgress } from '@/components/guide/GuideProgress'
import { GuideView } from '@/components/guide/GuideView'
import { HistoryPanel } from '@/components/history/HistoryPanel'
import { readCssVarNumber, readMotionDurationMs } from '@/components/map-layer/cssVar'
import { MapInstanceContext } from '@/components/map-layer/MapContext'
import { MapLayerAnchorPin } from '@/components/map-layer/MapLayerAnchorPin'
import { MapLayerClusterMarker } from '@/components/map-layer/MapLayerClusterMarker'
import { MapLayerDestinationPin } from '@/components/map-layer/MapLayerDestinationPin'
import { MapLayerDeviationLine } from '@/components/map-layer/MapLayerDeviationLine'
import { MapLayerPlaceMarker } from '@/components/map-layer/MapLayerPlaceMarker'
import { MapLayerRadiusRing } from '@/components/map-layer/MapLayerRadiusRing'
import { MapLayerRouteLine } from '@/components/map-layer/MapLayerRouteLine'
import { MapStage } from '@/components/map-layer/MapStage'
import { MapControlFitResults } from '@/components/map-control/MapControlFitResults'
import { MapControlMyLocation } from '@/components/map-control/MapControlMyLocation'
import { MapControlZoom } from '@/components/map-control/MapControlZoom'
import { PlaceChosenCard } from '@/components/place/PlaceChosenCard'
import { PlaceReviewEvidence } from '@/components/place/PlaceReviewEvidence'
import { PlaceShortlist } from '@/components/place/PlaceShortlist'
import { ResultsDeckActions } from '@/components/results/ResultsDeckActions'
import { ResultsListPanel } from '@/components/results/ResultsListPanel'
import { ResultsStaleVeil } from '@/components/results/ResultsStaleVeil'
import { ResultsSwipeDeck } from '@/components/results/ResultsSwipeDeck'
import { RouteSummary } from '@/components/route/RouteSummary'
import { SearchClarifyCard } from '@/components/search/SearchClarifyCard'
import { SearchDock } from '@/components/search/SearchDock'
import { SearchRecommendChip } from '@/components/search/SearchRecommendChip'
import { SearchStarterChips } from '@/components/search/SearchStarterChips'
import { SearchUnderstoodPill } from '@/components/search/SearchUnderstoodPill'
import { ShellBudgetBadge } from '@/components/shell/ShellBudgetBadge'
import { ShellNotice } from '@/components/shell/ShellNotice'
import { ShellOverlayFrame } from '@/components/shell/ShellOverlayFrame'
import { ShellThemeToggle } from '@/components/shell/ShellThemeToggle'
import { tokens } from '@/tokens/tokens'

import {
  buildConditionLabelMap,
  buildEchoChipItems,
  buildEvidenceByPlaceId,
  buildNotesByPlaceId,
  computeAgentBubble,
  computeChosenDeviation,
  computeFreeSpotBesideDeck,
  computeMapPadding,
  computeNarrowListMaxHeight,
  isPointInRect,
  RENDERED_PLACE_FIELDS,
  toRouteSummaryDeviation,
  useBreakpoint,
  useElapsedSeconds,
  useElementRect,
} from './mapScreen.helpers'

import type { ResultsListPanelRow } from '@/components/results/ResultsListPanel'
import type { ResultsListRowStatus } from '@/components/results/ResultsListRow'
import type { PlaceMarkerState } from '@/components/map-layer/MapLayerPlaceMarker'
import type { MapStageFocus } from '@/components/map-layer/MapStage'
import type { SearchChipRowItem } from '@/components/search/SearchChipRow'
import type { ReviewEvidenceStatus } from '@/components/place/PlaceReviewEvidence'
import type { ShellNoticeItem, ShellNoticeTone } from '@/components/shell/ShellNotice'
import type { ClarifyOption, ErrorData, ReviewsResponse } from '@/lib/api/types'
import type { LatLng } from '@/lib/geo'
import type { HistoryEntry, HistoryTurnKind } from '@/lib/history'
import type { Map as MaplibreMap } from 'maplibre-gl'
import type { ReactNode } from 'react'

const GUIDE_STAGE_ORDER = ['guide.collect', 'guide.write', 'guide.page'] as const
/** 맨 위 카드가 가려져 있을 때 지도를 옮기는 길이 — "지도 이동"은 이 토큰의 명시된 용례다
 * (tokens.ts 참조, MapStage.tsx의 MOVE_DURATION_MS와 같은 값·같은 패턴). */
const TOP_CARD_PAN_DURATION_MS = String(tokens.motion.duration.long.value)
/** 카드가 마커에서 화면 가운데로 커져 나오고, 닫으면 마커로 돌아가 작아지는 시간 — "카드가 날아가는 동작" 토큰. */
const DECK_REVEAL_DURATION_MS = String(tokens.motion.duration.cardFly.value)
/** 카드가 마커 자리에 있을 때의 크기(가운데 크기 대비). */
const DECK_AT_MARKER_SCALE = 0.15
type LikedPlace = { id: string; displayName: string }

export function MapScreen() {
  const breakpoint = useBreakpoint()
  const isNarrow = breakpoint === 'narrow'
  const turn = useTurnStore()
  const results = useResultsStore()
  const capturedErrors = useErrorLogStore((s) => s.errors)

  const mockFlow = getMockFlowFromUrl()

  // ---------------------------------------------------------------------
  // 화면 전용 상태(store에 안 두는 것 — 순수 UI 상태)
  // ---------------------------------------------------------------------
  const [inputValue, setInputValue] = useState('')
  const [sheetOpen, setSheetOpen] = useState(false)
  // 768~1023(medium)은 목록 접힘이 기본(수정 발주 2단계).
  const [listCollapsed, setListCollapsed] = useState(() => breakpoint === 'medium')
  const [historyOpen, setHistoryOpen] = useState(false)
  const [answerSheetOpen, setAnswerSheetOpen] = useState(false)
  const [historyEntries, setHistoryEntries] = useState<HistoryEntry[]>([])
  const [historySaveError, setHistorySaveError] = useState<string | null>(null)
  const [isHistoryView, setIsHistoryView] = useState(false)
  const [historyViewTimestamp, setHistoryViewTimestamp] = useState<number | null>(null)
  const [notices, setNotices] = useState<ShellNoticeItem[]>([])
  const [mapInstance, setMapInstance] = useState<MaplibreMap | null>(null)
  const [mapMoveTick, setMapMoveTick] = useState(0)
  // 카드 뭉치는 평소에는 닫혀 있고(지도에는 마커만), 마커·목록 줄을 누르면 그 마커 자리에서
  // 화면 가운데로 커져 나온다(하린 지시 2026-09-27). deckSeq는 "새로 열기" 횟수 — 이미 열려 있을
  // 때 다른 마커를 눌러도 그 마커에서 다시 날아오게 한다.
  const [deckOpen, setDeckOpen] = useState(false)
  // 답변 전 작업 무대가 치워지면 한 번 더 결과에 맞춘다(무대를 피해 위로 몰아 뒀던 마커를 넓게 편다).
  const [refitTick, setRefitTick] = useState(0)
  const [deckSeq, setDeckSeq] = useState(0)
  const [swipeRequest, setSwipeRequest] = useState<{ id: string; dir: 1 | -1; seq: number } | null>(null)
  const deckOriginRef = useRef<{ x: number; y: number } | null>(null)
  const [deckScope, animateDeck] = useAnimate<HTMLDivElement>()
  const [lastKnownLocation, setLastKnownLocation] = useState<LatLng | null>(null)
  const [dragDx, setDragDx] = useState(0)
  const [topCardId, setTopCardId] = useState<string | null>(null)
  const [guideDialogOpen, setGuideDialogOpen] = useState(false)
  const [guideStartedAt, setGuideStartedAt] = useState<number | null>(null)
  const [guideViewOpen, setGuideViewOpen] = useState(false)
  const [reviewStatusByPlace, setReviewStatusByPlace] = useState<Record<string, ReviewEvidenceStatus>>({})
  const [reviewDataByPlace, setReviewDataByPlace] = useState<Record<string, ReviewsResponse>>({})
  const [reviewErrorByPlace, setReviewErrorByPlace] = useState<Record<string, string>>({})
  // "직접 입력" 선택 — 카드는 입력칸을 안 그리므로, 다음 명령창 전송을 이 되묻기의 답으로
  // 보낸다(SearchClarifyCard의 onRequestInput 계약, 수정 발주 2단계 SearchClarifyCard 변경분).
  const [pendingClarify, setPendingClarify] = useState<{ replyTo: string; clarifyOption: ClarifyOption['type'] } | null>(null)

  const listPanelRef = useRef<HTMLDivElement>(null)
  const deckSlotRef = useRef<HTMLDivElement>(null)
  const dockSlotRef = useRef<HTMLDivElement>(null)
  const savedHistoryTurnIdRef = useRef<string | null>(null)
  const notifiedErrorsRef = useRef(new Set<string>())
  const lastNotifiedCapturedErrorCount = useRef(0)

  // 768~1023으로 "막" 넘어온 순간에만 접힌 기본값으로 되돌린다(그 이후 펼치기는 유지).
  useEffect(() => {
    if (breakpoint === 'medium') setListCollapsed(true)
  }, [breakpoint])

  const response = turn.response
  // "이전 결과 흐리게"(발주서 9절): response가 비는 동안(새 턴이 일하는 중) previousResponse로
  // 옛 카드·목록·마커를 계속 그리고, isStaleResults일 때만 흐리게 표시한다.
  // 새 턴이 실패(phase:'error')해도 previousResponse는 계속 보여준다 — 검증 중 발견: 'working'
  // 때만 보여주면, 다시 물은 질문이 실패하는 순간(clarify로 빠지거나 에러가 나는 등 phase가
  // 'working'을 벗어나는 모든 경우) 방금까지 잘 보이던 이전 결과·마커가 이유 없이 통째로
  // 사라지는 것처럼 보인다. "새 places가 와야 비로소 치운다"는 원래 취지(turnStore의 'places'
  // 핸들러가 previousResponse를 null로 비움)를 지키려면 idle(완전히 새 세션)일 때만 뺀다.
  const displayResponse = response ?? (turn.phase !== 'idle' ? turn.previousResponse : null)
  const isStaleResults = !response && Boolean(displayResponse)
  const places = displayResponse?.places ?? []

  // ---------------------------------------------------------------------
  // 파생 데이터
  // ---------------------------------------------------------------------
  const placesWithDeviation = useMemo(
    () => attachRouteDeviation(places, displayResponse?.route?.decodedPoints),
    [places, displayResponse?.route],
  )
  const placesById = useMemo(() => new Map(placesWithDeviation.map((p) => [p.id, p])), [placesWithDeviation])
  const distributionCtx = useMemo(() => computeDistributionContext(places), [places])
  const conditionLabelMap = useMemo(
    () => buildConditionLabelMap(turn.understood?.conditions ?? null, turn.answer),
    [turn.understood, turn.answer],
  )
  const notesByPlaceId = useMemo(() => buildNotesByPlaceId(turn.answer), [turn.answer])
  const evidenceByPlaceId = useMemo(() => buildEvidenceByPlaceId(turn.answer, conditionLabelMap), [turn.answer, conditionLabelMap])

  const chosenPlace = results.chosen ? placesById.get(results.chosen) : undefined
  const chosenDeviation = useMemo(
    () => computeChosenDeviation(chosenPlace, displayResponse?.route ?? null),
    [chosenPlace, displayResponse?.route],
  )

  const anchorFallback = useMemo(
    () => (displayResponse ? resolveAnchorWithFallback(displayResponse.searchParams.location, displayResponse.places) : null),
    [displayResponse],
  )

  const markerPoints = useMemo(
    () =>
      placesWithDeviation
        .filter((p) => p.lat != null && p.lng != null)
        .map((p) => ({ id: p.id, lat: p.lat as number, lng: p.lng as number })),
    [placesWithDeviation],
  )

  // ---------------------------------------------------------------------
  // 마커 묶음 — 화면 픽셀(36px) 기준, 줌·이동마다 다시 계산한다(수정 발주 2단계 "높음").
  // 20m 이내는 화면 거리와 상관없이 항상 묶는다(발주서 3-4 최소 기준).
  // ---------------------------------------------------------------------
  useEffect(() => {
    if (!mapInstance) return
    const handler = () => setMapMoveTick((t) => t + 1)
    mapInstance.on('move', handler)
    mapInstance.on('zoom', handler)
    return () => {
      mapInstance.off('move', handler)
      mapInstance.off('zoom', handler)
    }
  }, [mapInstance])

  const markerGroups = useMemo(() => {
    if (!mapInstance) return groupByProximity(markerPoints, 20)
    const project = (p: LatLng) => mapInstance.project([p.lng, p.lat])
    return groupByScreenProximity(markerPoints, project, 36, 20)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [markerPoints, mapInstance, mapMoveTick])

  // fitPoints는 진짜 새 검색(placesRevision)에서만 다시 계산한다 — 가이드의 enriched 병합처럼
  // 좌표는 그대로인 갱신에 매번 지도를 다시 맞추지 않는다.
  const fitPoints = useMemo(() => {
    if (!response) return null
    // 수정 발주 5단계 — "결과 전체 보기"는 반경 원이 아니라 결과 마커들(+기준점)의 경계
    // 상자에 맞춘다(애플 지도 방식). radius를 안 넘기면 computeFitContentPoints가 반경 원
    // 둘레 점을 안 더하니 반경 원은 화면 밖으로 잘려도 된다 — 원 자체(MapLayerRadiusRing)는
    // 그대로 그려지고, fitBounds가 맞추는 범위만 바뀐다.
    const { points } = computeFitContentPoints({
      places: markerPoints,
      route: response.route ? { decodedPoints: response.route.decodedPoints } : null,
      anchor: anchorFallback ? { lat: anchorFallback.lat, lng: anchorFallback.lng } : null,
      strategyUsed: response.meta.strategyUsed,
    })
    return points.length ? points : null
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turn.placesRevision, refitTick])

  const focus: MapStageFocus | null = turn.mapFocus ? { lat: turn.mapFocus.lat, lng: turn.mapFocus.lng } : null

  // ---------------------------------------------------------------------
  // 지도 여백 — 떠 있는 모듈(목록창·카드 뭉치·명령창)의 실측 크기로 계산한다
  // (수정 발주 2단계 "치명" — 고정값이었을 때는 카드 뒤로 마커·경로선이 숨었다).
  // ---------------------------------------------------------------------
  const listRect = useElementRect(listPanelRef)
  const deckSlotRect = useElementRect(deckSlotRef)
  const dockSlotRect = useElementRect(dockSlotRef)

  const mapPadding = useMemo(
    () =>
      computeMapPadding({
        breakpoint,
        viewportHeight: typeof window === 'undefined' ? 900 : window.innerHeight,
        viewportWidth: typeof window === 'undefined' ? 1440 : window.innerWidth,
        controlsWidth: readCssVarNumber('--size-hit-min', 44),
        list: listRect,
        dock: dockSlotRect,
      }),
    [breakpoint, listRect, dockSlotRect],
  )

  // 좁은 화면 시트 안 목록의 최대 높이(검증 지적 2026-09-25 1번) — dockSlotRect.height는
  // 시트가 열렸는지와 무관하게 항상 같은 값이라(명령창 자기 크기), 순환 계산 없이 안전하다.
  const narrowListMaxHeightPx = computeNarrowListMaxHeight(
    typeof window === 'undefined' ? 800 : window.innerHeight,
    dockSlotRect?.height ?? 0,
  )

  // 줌 보정(아래 두 효과)은 화면 한가운데가 아니라 "맞춘 결과의 가운데"를 고정점으로 한다.
  // fitBounds는 결과를 padding이 만든 빈 영역 가운데에 놓는데, zoomIn/zoomOut은 화면 가운데를
  // 기준으로 확대해서, 빈 영역이 한쪽(예: 목록창과 카드 사이)에 있으면 확대할수록 결과가
  // 목록창 뒤로 밀려났다(감독 확인 2026-09-25, 1440에서 마커 0개 보임).
  const fitCenter = useMemo<[number, number] | null>(() => {
    if (!fitPoints || fitPoints.length === 0) return null
    let minLat = Infinity, maxLat = -Infinity, minLng = Infinity, maxLng = -Infinity
    for (const p of fitPoints) {
      minLat = Math.min(minLat, p.lat); maxLat = Math.max(maxLat, p.lat)
      minLng = Math.min(minLng, p.lng); maxLng = Math.max(maxLng, p.lng)
    }
    return [(minLng + maxLng) / 2, (minLat + maxLat) / 2]
  }, [fitPoints])

  // 마커의 화면 좌표(페이지 기준). 좌표가 없거나 지도가 아직 없으면 null.
  const markerScreenPoint = useCallback(
    (id: string): { x: number; y: number } | null => {
      const place = placesById.get(id)
      if (!mapInstance || place?.lat == null || place?.lng == null) return null
      const point = mapInstance.project([place.lng, place.lat])
      const container = mapInstance.getContainer().getBoundingClientRect()
      return { x: container.left + point.x, y: container.top + point.y }
    },
    [mapInstance, placesById],
  )

  // 카드가 떠 있는 동안 그 카드의 마커를 카드 옆 빈자리로 옮긴다(가운데로 옮기면 카드 뒤에 숨는다).
  // onlyIfHidden이면 이미 보이는 마커는 안 움직인다.
  const panToFreeArea = useCallback(
    (id: string, opts: { zoom?: number; onlyIfHidden?: boolean } = {}) => {
      const place = placesById.get(id)
      if (!mapInstance || place?.lat == null || place?.lng == null) return
      const container = mapInstance.getContainer().getBoundingClientRect()
      const deckRect = deckScope.current?.getBoundingClientRect() ?? deckSlotRef.current?.getBoundingClientRect() ?? null
      const point = markerScreenPoint(id)
      if (opts.onlyIfHidden && point && opts.zoom == null) {
        const inView = isPointInRect(point, {
          top: container.top + mapPadding.top,
          bottom: container.bottom - mapPadding.bottom,
          left: container.left + mapPadding.left,
          right: container.right - mapPadding.right,
        })
        const underDeck = deckRect ? isPointInRect(point, deckRect, 24) : false
        if (inView && !underDeck) return
      }
      const spot = deckRect
        ? computeFreeSpotBesideDeck(container, mapPadding, deckRect, isNarrow)
        : {
            x: container.left + mapPadding.left + (container.width - mapPadding.left - mapPadding.right) / 2,
            y: container.top + mapPadding.top + (container.height - mapPadding.top - mapPadding.bottom) / 2,
          }
      // easeTo의 offset은 "여백을 뺀 영역의 가운데"에서 잰다(setPadding이 걸어 둔 여백).
      const centerX = container.left + mapPadding.left + (container.width - mapPadding.left - mapPadding.right) / 2
      const centerY = container.top + mapPadding.top + (container.height - mapPadding.top - mapPadding.bottom) / 2
      mapInstance.easeTo({
        center: [place.lng, place.lat],
        ...(opts.zoom != null ? { zoom: opts.zoom } : {}),
        offset: [spot.x - centerX, spot.y - centerY],
        duration: readMotionDurationMs(TOP_CARD_PAN_DURATION_MS),
      })
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mapInstance, placesById, mapPadding, isNarrow, markerScreenPoint],
  )

  // 카드가 떠 있을 때 맨 위 카드가 바뀌면(넘기거나 다른 마커를 누르면) 그 마커가 카드에 가려져
  // 있는지 보고, 가려져 있을 때만 옮긴다. 카드가 막 커져 나오는 중에는 다 커진 뒤에 잰다.
  useEffect(() => {
    if (!deckOpen || !topCardId || results.chosen) return
    const timer = window.setTimeout(() => panToFreeArea(topCardId, { onlyIfHidden: true }), readMotionDurationMs(DECK_REVEAL_DURATION_MS))
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topCardId, deckOpen, deckSeq])

  // 결정하면 줌 16으로, 결정 카드 옆 빈자리에 그 장소를 둔다(수정 발주 2단계 + 2026-09-27).
  useEffect(() => {
    if (!results.chosen) return
    setDeckOpen(true)
    const id = results.chosen
    const timer = window.setTimeout(() => panToFreeArea(id, { zoom: 16 }), readMotionDurationMs(DECK_REVEAL_DURATION_MS))
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [results.chosen])

  // 결과 전체 보기 뒤 "묶음이 너무 뭉쳐 있으면" 줌인(수정 발주 5단계, 감독 지시로 반경 80%
  // 보정을 대체) — "결과 전체 보기"는 이제 반경 원이 아니라 결과 마커(+기준점) 경계 상자에
  // 맞춘다(위 fitPoints 계산, 반경 원은 잘려도 된다). 그런데 장소가 좁은 곳에 몰려 있으면
  // 경계 상자 자체가 작아 fitBounds가 필요 이상으로 넉넉하게 줌아웃할 수 있다 — 36px 화면
  // 묶음 기준으로 장소 5곳 이상인데 묶음이 2개 이하로 뭉쳐 보이면 한 단계씩 줌인해서 나뉘게
  // 한다(최대 +2). 단, 맨 위 카드 마커가 "카드 밖 보이는 영역"을 벗어나면 더 줌인하지 않는다
  // (감독 지시: 맨 위 카드 마커는 반드시 빈 직사각형 안에).
  useEffect(() => {
    if (!mapInstance || !fitPoints || fitPoints.length === 0) return
    if (markerPoints.length < 5) return
    let cancelled = false

    const isTooClustered = () => {
      const project = (p: LatLng) => mapInstance.project([p.lng, p.lat])
      const groups = groupByScreenProximity(markerPoints, project, 36, 20)
      return groups.length <= 2
    }

    const topCardInSafeArea = () => {
      if (!deckOpen || !topCardId) return true
      const place = placesById.get(topCardId)
      if (place?.lat == null || place?.lng == null) return true
      const point = mapInstance.project([place.lng, place.lat])
      const container = mapInstance.getContainer().getBoundingClientRect()
      const screenX = container.left + point.x
      const screenY = container.top + point.y
      return (
        screenX >= container.left + mapPadding.left &&
        screenX <= container.right - mapPadding.right &&
        screenY >= container.top + mapPadding.top &&
        screenY <= container.bottom - mapPadding.bottom
      )
    }

    const attempt = (round: number) => {
      if (cancelled || round > 2) return
      if (!isTooClustered()) return // 이미 나뉘어 보인다 — 끝
      if (!topCardInSafeArea()) return // 더 줌인하면 맨 위 카드가 가려질 위험 — 멈춘다
      mapInstance.easeTo({ zoom: mapInstance.getZoom() + 1, ...(fitCenter ? { around: fitCenter } : {}), duration: readMotionDurationMs(TOP_CARD_PAN_DURATION_MS) })
      window.setTimeout(() => attempt(round + 1), readMotionDurationMs(TOP_CARD_PAN_DURATION_MS) + 200)
    }

    const timer = window.setTimeout(() => attempt(1), readMotionDurationMs(TOP_CARD_PAN_DURATION_MS) + 300)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapInstance, fitPoints])

  // 결과 전체 보기(fitBounds) 뒤 보정(수정 발주 3단계 5번, 4단계에서 반경 검색 제외로 조정) —
  // 경로 전체를 같이 맞추다 보면(route-search처럼 경로가 길수록) 결과 마커 일부가 우연히
  // 카드 뭉치 뒤에 남을 수 있다. "정말 나아질 때만, 딱 한 번"만 줌아웃해 보고, 나아지지
  // 않으면 원래 줌으로 되돌린다. 반경 검색은 위 효과가 이미 "구분되는 줌"을 만들어 주므로
  // 여기서 또 줌아웃하면 그 효과를 무너뜨린다 — 경로가 있을 때만(반경 검색 제외) 적용한다.
  useEffect(() => {
    if (!mapInstance || !fitPoints || fitPoints.length === 0) return
    if (displayResponse?.meta.strategyUsed === 'radius') return
    let cancelled = false
    let pendingTimer: number | null = null

    const countOccluded = () => {
      const container = mapInstance.getContainer()
      const containerRect = container.getBoundingClientRect()
      const markerEls = Array.from(container.querySelectorAll<HTMLElement>('.maplibregl-marker'))
      let n = 0
      for (const el of markerEls) {
        const r = el.getBoundingClientRect()
        const cx = r.left + r.width / 2
        const cy = r.top + r.height / 2
        if (cx < containerRect.left || cx > containerRect.right || cy < containerRect.top || cy > containerRect.bottom) continue
        const hit = document.elementFromPoint(cx, cy)
        if (!hit || el.contains(hit)) continue
        if (hit.closest('[data-slot]')) n++
      }
      return n
    }

    pendingTimer = window.setTimeout(() => {
      if (cancelled) return
      const before = countOccluded()
      if (before === 0) return // 다 보인다 — 끝

      const zoomBeforeNudge = mapInstance.getZoom()
      mapInstance.easeTo({ zoom: zoomBeforeNudge - 1, ...(fitCenter ? { around: fitCenter } : {}), duration: readMotionDurationMs(TOP_CARD_PAN_DURATION_MS) })

      pendingTimer = window.setTimeout(() => {
        if (cancelled) return
        const after = countOccluded()
        if (after >= before) {
          // 나아지지 않았다(같거나 더 나빠짐) — 줌아웃을 되돌린다(감독 지시: 줄어들 때만 적용).
          mapInstance.easeTo({ zoom: zoomBeforeNudge, ...(fitCenter ? { around: fitCenter } : {}), duration: readMotionDurationMs(TOP_CARD_PAN_DURATION_MS) })
        }
        if (after > 0) {
          void runSelfCheckReport({
            turnId: turn.turnId ?? 'no-turn',
            page: window.location.pathname,
            checks: [],
            errors: [`결과 전체 보기 뒤에도 마커 ${Math.min(before, after)}개가 가려진 채로 남았어요`],
            devMode: import.meta.env.DEV,
          })
        }
      }, readMotionDurationMs(TOP_CARD_PAN_DURATION_MS) + 200)
    }, readMotionDurationMs(TOP_CARD_PAN_DURATION_MS) + 300)

    return () => {
      cancelled = true
      if (pendingTimer != null) window.clearTimeout(pendingTimer)
    }
  }, [mapInstance, fitPoints, turn.turnId, displayResponse?.meta.strategyUsed])

  // ---------------------------------------------------------------------
  // 알림
  // ---------------------------------------------------------------------
  const pushNotice = useCallback((message: string, tone: ShellNoticeTone = 'info') => {
    setNotices((prev) => [...prev, { id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, message, tone }])
  }, [])
  const dismissNotice = useCallback((id: string) => {
    setNotices((prev) => prev.filter((n) => n.id !== id))
  }, [])

  // ---------------------------------------------------------------------
  // 새 턴이 오면 카드 뭉치를 새로 채운다(진짜 새 검색 결과일 때만 — placesRevision 참조)
  // ---------------------------------------------------------------------
  useEffect(() => {
    if (!response) return
    results.setPlaces(placesWithDeviation, response.distanceMode ?? 'radius')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turn.placesRevision])

  // ---------------------------------------------------------------------
  // 턴 오류 -> 알림(같은 오류 중복 방지)
  // ---------------------------------------------------------------------
  useEffect(() => {
    for (const [stage, err] of Object.entries(turn.errors) as [string, ErrorData][]) {
      const key = `${turn.turnId}-${stage}-${err.message}`
      if (notifiedErrorsRef.current.has(key)) continue
      notifiedErrorsRef.current.add(key)
      pushNotice(err.message, err.recoverable ? 'warning' : 'error')
    }
  }, [turn.errors, turn.turnId, pushNotice])

  // ---------------------------------------------------------------------
  // window.onerror/unhandledrejection(main.tsx에서 잡음) -> 알림 + 보고
  // ---------------------------------------------------------------------
  useEffect(() => {
    if (capturedErrors.length <= lastNotifiedCapturedErrorCount.current) return
    const fresh = capturedErrors.slice(lastNotifiedCapturedErrorCount.current)
    lastNotifiedCapturedErrorCount.current = capturedErrors.length
    for (const err of fresh) pushNotice(`오류가 발생했어요: ${err.message}`, 'error')
    void runSelfCheckReport({
      turnId: turn.turnId ?? 'no-turn',
      page: window.location.pathname,
      checks: [],
      errors: fresh.map((e) => e.message),
      devMode: import.meta.env.DEV,
    })
  }, [capturedErrors, turn.turnId, pushNotice])

  // ---------------------------------------------------------------------
  // 자가 점검(발주서 7절): 그린 뒤(다음 프레임) 실제 DOM/지도에서 세어 확인한다.
  // results.order·markerGroups가 실제로 채워진 뒤에만 실행되도록 그것들을 의존값으로
  // 둔다(수정 발주 2단계 — 예전에는 같은 effect에서 아직 빈 배열을 읽어 매번 가짜로
  // 실패 보고를 했다).
  // ---------------------------------------------------------------------
  useEffect(() => {
    if (!response || !turn.turnId) return
    const raf = requestAnimationFrame(() => {
      const fieldChecks = checkRequiredPlaceFields(response.places)
      const missingCount = fieldChecks.filter((f) => f.missing.length > 0).length

      const renderedCardCount = listPanelRef.current?.querySelectorAll('li').length ?? 0
      const renderedMarkerCount = mapInstance?.getContainer().querySelectorAll('.maplibregl-marker').length ?? 0
      const countResult = checkResultCounts(response.places, renderedCardCount, renderedMarkerCount)

      // route-rendered: 데이터가 아니라 지도에 실제로 레이어가 붙었는지로 확인한다.
      const routeLayerOnMap = Boolean(mapInstance?.getLayer('route-line-layer'))
      const routeResult = checkRouteRendered(Boolean(response.route), routeLayerOnMap)

      const checks = [
        toClientCheck('required-fields-missing', 0, missingCount),
        toClientCheck('card-count', countResult.expectedCards, countResult.actualCards),
        toClientCheck('marker-count', countResult.expectedMarkers, countResult.actualMarkers),
        toClientCheck('route-rendered', true, routeResult.ok),
      ]
      const errors: string[] = []
      if (missingCount > 0) errors.push('일부 장소에 필수 필드(id/lat/lng/placeUrl)가 빠졌어요')
      if (!countResult.ok) errors.push(`카드·마커 개수가 장소 수와 달라요(카드 ${countResult.actualCards}/${countResult.expectedCards}, 마커 ${countResult.actualMarkers}/${countResult.expectedMarkers})`)
      if (!routeResult.ok) errors.push('경로가 있는데 경로선이 그려지지 않았어요')

      if (import.meta.env.DEV && response.places[0]) {
        const received = extractPresentFields(response.places[0] as unknown as Record<string, unknown>)
        const coverage = computeDisplayCoverage(received, RENDERED_PLACE_FIELDS)
        if (coverage.missing.length) {
          // eslint-disable-next-line no-console
          console.warn('[self-check] 화면에 안 그린 필드', coverage.missing)
        }
      }

      void runSelfCheckReport({ turnId: turn.turnId!, page: window.location.pathname, checks, errors, devMode: import.meta.env.DEV })
    })
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [response, results.order, markerGroups, mapInstance])

  // "누름 검사"(수정 발주 2단계 8-c)는 일부러 위 effect와 분리한다 — markerGroups는 지도가
  // 움직이는 동안(move 이벤트마다) 계속 바뀌는데, 같이 묶으면 애니메이션 한 번에 검사가 수십
  // 번 돌아 같은 내용의 알림이 쌓인다(실제 겪은 문제 — 찜 캐러셀 스크롤 밖 버튼이 전부 걸려
  // 알림이 화면을 뒤덮었다). 대신 "상태가 실제로 바뀌었다고 볼 만한" 값에만 묶고, 일정 시간
  // 조용해진 뒤 한 번만 검사하며, 실패 내용이 저번과 같으면 알림을 또 띄우지 않는다.
  const lastHitTestSignatureRef = useRef<string>('')
  useEffect(() => {
    if (!import.meta.env.DEV || !turn.turnId) return
    const timer = window.setTimeout(() => {
      // 지도 마커는 뺀다 — 카드·작업 무대가 떠 있는 동안 그 밑 마커가 가려지는 것은 설계대로다
      // (하린 지시 2026-09-27: 고르면 그때 화면을 가린다). 카드 옆 마커는 panToFreeArea가 따로 챙긴다.
      const hitFailures = runHitTestCheck({
        selector: 'button:not(.maplibregl-marker *), a[href]:not(.maplibregl-marker *), [role="button"]:not(.maplibregl-marker *)',
      })
      const signature = hitFailures.map((f) => `${f.selector}:${f.reason}`).sort().join('|')
      if (hitFailures.length === 0) {
        lastHitTestSignatureRef.current = ''
        return
      }
      if (signature === lastHitTestSignatureRef.current) return // 같은 실패를 또 알리지 않는다
      lastHitTestSignatureRef.current = signature
      // eslint-disable-next-line no-console
      console.warn('[self-check] 누름 검사 실패', hitFailures)
      pushNotice(`개발 모드: 버튼 ${hitFailures.length}개가 다른 요소에 가려져 있어요`, 'warning')
      void runSelfCheckReport({
        turnId: turn.turnId!,
        page: window.location.pathname,
        checks: [],
        errors: hitFailures.map((f) => `누름 검사 실패: ${f.selector} (${f.reason})`),
        devMode: true,
      })
    }, 800)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turn.turnId, results.queue.length, results.chosen, results.liked.length, results.passed.length, sheetOpen, listCollapsed, historyOpen])

  // ---------------------------------------------------------------------
  // 가이드를 실제로 열면 확인한다
  // ---------------------------------------------------------------------
  useEffect(() => {
    if (!guideViewOpen || !turn.guide.guide || !turn.turnId) return
    const result = checkGuideOpened(true, true)
    void runSelfCheckReport({
      turnId: turn.turnId,
      page: window.location.pathname,
      checks: [toClientCheck('guide-opened', true, result.ok)],
      errors: [],
      devMode: import.meta.env.DEV,
    })
  }, [guideViewOpen, turn.guide.guide, turn.turnId])

  // ---------------------------------------------------------------------
  // 턴이 끝나면 기록에 저장한다
  // ---------------------------------------------------------------------
  const refreshHistory = useCallback(async () => {
    const entries = await listHistoryEntries()
    setHistoryEntries(entries)
  }, [])

  useEffect(() => {
    void refreshHistory()
  }, [refreshHistory])

  useEffect(() => {
    if (!turn.done || turn.done.cancelled || turn.done.awaiting === 'clarify') return
    if (!turn.turnId || savedHistoryTurnIdRef.current === turn.turnId) return
    savedHistoryTurnIdRef.current = turn.turnId

    const entry: HistoryEntry = {
      id: turn.turnId,
      message: turn.message ?? '',
      timestamp: Date.now(),
      favorite: false,
      kind: (turn.understood?.action ?? 'search') as HistoryTurnKind,
      understood: turn.understood,
      response: turn.response,
      answer: turn.answer,
      recommendations: turn.recommendations,
      liked: results.liked,
      passed: results.passed,
      chosen: results.chosen,
      sort: results.sort,
      guideUrl: turn.guide.url,
      reviewedPlaceIds: Object.keys(reviewDataByPlace),
    }
    void addHistoryEntry(entry).then((result) => {
      if (!result.ok) {
        const message = `질문 기록 저장에 실패했어요${result.error ? `: ${result.error}` : ''}`
        setHistorySaveError(message)
        pushNotice(message, 'warning')
      } else {
        setHistorySaveError(null)
        void refreshHistory()
      }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turn.done])

  // ---------------------------------------------------------------------
  // 질문 보내기
  // ---------------------------------------------------------------------
  const sendMessage = useCallback(
    (text: string) => {
      const message = text.trim()
      if (!message) return
      setInputValue('')
      setIsHistoryView(false)
      setHistoryViewTimestamp(null)
      setGuideDialogOpen(false)
      setGuideViewOpen(false)
      setPendingClarify(null)
      void turn.startTurn({
        message,
        session: turn.session ?? undefined,
        clientLocation: lastKnownLocation ?? undefined,
      })
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [turn.session, lastKnownLocation],
  )

  const handleSubmit = useCallback(() => {
    const message = inputValue.trim()
    if (!message) return
    if (pendingClarify) {
      setInputValue('')
      setIsHistoryView(false)
      setPendingClarify(null)
      void turn.startTurn({
        message,
        session: turn.session ?? undefined,
        replyTo: pendingClarify.replyTo,
        clarifyOption: pendingClarify.clarifyOption,
        clientLocation: lastKnownLocation ?? undefined,
      })
      return
    }
    sendMessage(message)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inputValue, sendMessage, pendingClarify, turn.session, lastKnownLocation])

  const handleClarifyGeolocation = useCallback(
    (option: ClarifyOption) => {
      if (!navigator.geolocation) {
        pushNotice('이 브라우저는 위치 정보를 지원하지 않아요', 'warning')
        return
      }
      const replyTo = turn.turnId ?? undefined
      setIsHistoryView(false)
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const loc = { lat: pos.coords.latitude, lng: pos.coords.longitude }
          setLastKnownLocation(loc)
          void turn.startTurn({
            message: '지금 내 위치 근처',
            session: turn.session ?? undefined,
            replyTo,
            clarifyOption: option.type,
            clientLocation: loc,
          })
        },
        () => pushNotice('위치를 확인할 수 없어요', 'warning'),
        { enableHighAccuracy: true, timeout: 8000 },
      )
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [turn.turnId, turn.session],
  )

  // "직접 입력" — 카드는 입력칸을 그리지 않는다(SearchClarifyCard 설계). 되묻기 맥락을
  // 보관해 뒀다가 다음 명령창 전송(handleSubmit)에서 그 답으로 보내고, 명령창에 포커스를 옮긴다.
  const handleClarifyRequestInput = useCallback(
    (option: ClarifyOption) => {
      if (!turn.turnId) return
      setPendingClarify({ replyTo: turn.turnId, clarifyOption: option.type })
      requestAnimationFrame(() => {
        dockSlotRef.current?.querySelector<HTMLInputElement>('input')?.focus()
      })
    },
    [turn.turnId],
  )

  // ---------------------------------------------------------------------
  // 지도 마커 상호작용
  // ---------------------------------------------------------------------
  // 카드 열기 — 누른 마커 자리에서 가운데로 커져 나온다(아래 useLayoutEffect가 움직임을 맡는다).
  const openDeckAt = useCallback(
    (placeId: string | null) => {
      if (placeId) results.selectRow(placeId)
      const originId = placeId ?? results.chosen ?? results.queue[0] ?? null
      deckOriginRef.current = originId ? markerScreenPoint(originId) : null
      setDeckOpen(true)
      setDeckSeq((n) => n + 1)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [markerScreenPoint, results.chosen, results.queue],
  )

  // 카드 닫기 — 맨 위 카드(결정했으면 결정한 곳)의 마커로 작아지며 돌아간다.
  const closeDeck = useCallback(() => {
    const finish = () => {
      setDeckOpen(false)
      if (useResultsStore.getState().cluster) useResultsStore.getState().closeCluster()
    }
    const el = deckScope.current
    const state = useResultsStore.getState()
    const targetId = state.chosen ?? state.queue[0] ?? null
    const target = targetId ? markerScreenPoint(targetId) : null
    const duration = readMotionDurationMs(DECK_REVEAL_DURATION_MS) / 1000
    if (!el || !target || duration === 0) {
      finish()
      return
    }
    const r = el.getBoundingClientRect()
    void animateDeck(
      el,
      { x: target.x - (r.left + r.width / 2), y: target.y - (r.top + r.height / 2), scale: DECK_AT_MARKER_SCALE, opacity: 0 },
      { duration, ease: 'easeIn' },
    ).then(finish)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [markerScreenPoint])

  // 열 때 움직임: 그려진 직후(칠하기 전) 카드 자리를 재서 마커 자리에서 시작해 가운데로 온다.
  useLayoutEffect(() => {
    if (!deckOpen) return
    const el = deckScope.current
    const origin = deckOriginRef.current
    const duration = readMotionDurationMs(DECK_REVEAL_DURATION_MS) / 1000
    if (!el || !origin || duration === 0) return
    const r = el.getBoundingClientRect()
    const dx = origin.x - (r.left + r.width / 2)
    const dy = origin.y - (r.top + r.height / 2)
    void animateDeck(el, { x: [dx, 0], y: [dy, 0], scale: [DECK_AT_MARKER_SCALE, 1], opacity: [0, 1] }, { duration, ease: [0.2, 0.8, 0.2, 1] })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deckSeq])

  // 새 질문을 보내면 떠 있던 카드는 닫는다.
  useEffect(() => {
    setDeckOpen(false)
  }, [turn.turnId])

  // Esc로 카드 닫기.
  useEffect(() => {
    if (!deckOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeDeck()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [deckOpen, closeDeck])

  const handleSelectMarker = useCallback(
    (placeId: string) => openDeckAt(placeId),
    [openDeckAt],
  )

  const handleOpenClusterMarker = useCallback(
    (memberIds: string[]) => {
      if (results.chosen || results.cluster) return
      results.openCluster(memberIds.join('|'), memberIds)
      openDeckAt(null)
      window.setTimeout(
        () => panToFreeArea(memberIds[0], { zoom: Math.min(18, (mapInstance?.getZoom() ?? 14) + 3) }),
        readMotionDurationMs(DECK_REVEAL_DURATION_MS),
      )
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [openDeckAt, panToFreeArea, mapInstance, results.chosen, results.cluster],
  )

  const handleCloseClusterFan = useCallback(() => {
    results.closeCluster()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleSelectListRow = useCallback(
    (id: string) => {
      if (isNarrow) setSheetOpen(false)
      openDeckAt(id)
    },
    [isNarrow, openDeckAt],
  )

  function markerStateFor(id: string): PlaceMarkerState {
    if (results.chosen === id) return 'chosen'
    if (results.passed.includes(id)) return 'passed'
    if (results.liked.includes(id)) return 'liked'
    if (deckOpen && results.queue[0] === id) return 'top'
    return 'default'
  }

  // ---------------------------------------------------------------------
  // 리뷰 근거(유료, 결정한 곳에서만 보여준다)
  // ---------------------------------------------------------------------
  const handleConfirmReview = useCallback(async (placeId: string) => {
    setReviewStatusByPlace((s) => ({ ...s, [placeId]: 'loading' }))
    try {
      const data = await getReviews(placeId, turn.session ?? '')
      setReviewDataByPlace((s) => ({ ...s, [placeId]: data }))
      setReviewStatusByPlace((s) => ({ ...s, [placeId]: 'loaded' }))
    } catch (err) {
      setReviewErrorByPlace((s) => ({ ...s, [placeId]: err instanceof Error ? err.message : '리뷰를 가져오지 못했어요' }))
      setReviewStatusByPlace((s) => ({ ...s, [placeId]: 'error' }))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turn.session])

  function renderReviewEvidence(placeId: string): ReactNode {
    const status = reviewStatusByPlace[placeId] ?? 'collapsed'
    return (
      <PlaceReviewEvidence
        status={status}
        estimatedCost={0.025}
        reviews={reviewDataByPlace[placeId]?.reviews}
        signals={reviewDataByPlace[placeId]?.signals}
        errorMessage={reviewErrorByPlace[placeId]}
        onOpen={() => setReviewStatusByPlace((s) => ({ ...s, [placeId]: 'confirm' }))}
        onConfirm={() => void handleConfirmReview(placeId)}
        onCancel={() => setReviewStatusByPlace((s) => ({ ...s, [placeId]: 'collapsed' }))}
      />
    )
  }

  // ---------------------------------------------------------------------
  // 가이드(유료)
  // ---------------------------------------------------------------------
  const guideElapsedSeconds = useElapsedSeconds(guideStartedAt)

  const activeGuideStage = useMemo(() => {
    for (const key of GUIDE_STAGE_ORDER) {
      if (turn.guide.stages[key].status === 'working') return { stage: key.split('.')[1] as 'collect' | 'write' | 'page', info: turn.guide.stages[key] }
    }
    for (let i = GUIDE_STAGE_ORDER.length - 1; i >= 0; i--) {
      if (turn.guide.stages[GUIDE_STAGE_ORDER[i]].status === 'done') {
        return { stage: GUIDE_STAGE_ORDER[i].split('.')[1] as 'collect' | 'write' | 'page', info: turn.guide.stages[GUIDE_STAGE_ORDER[i]] }
      }
    }
    return null
  }, [turn.guide.stages])

  const handleOpenGuide = useCallback(async () => {
    try {
      await turn.previewGuide()
      setGuideDialogOpen(true)
    } catch {
      pushNotice('가이드 비용을 확인하지 못했어요', 'error')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleConfirmGuide = useCallback(async () => {
    setGuideDialogOpen(false)
    setGuideStartedAt(Date.now())
    try {
      await turn.startGuideFlow()
    } catch {
      pushNotice('가이드를 시작하지 못했어요', 'error')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ---------------------------------------------------------------------
  // 기록(질문 기록·즐겨찾기)
  // ---------------------------------------------------------------------
  const handleExpandHistory = useCallback(async (id: string) => {
    const entry = await getHistoryEntry(id)
    if (!entry) {
      pushNotice('기록을 찾을 수 없어요', 'warning')
      return
    }
    useTurnStore.setState({
      turnId: entry.id,
      message: entry.message,
      phase: 'done',
      understood: entry.understood,
      clarify: null,
      recommendations: entry.recommendations,
      response: entry.response,
      previousResponse: null,
      answer: entry.answer,
      done: { durationMs: 0, settled: true },
      errors: {},
    })
    useResultsStore.getState().restore({
      order: entry.response?.places.map((p) => p.id) ?? [],
      liked: entry.liked,
      passed: entry.passed,
      chosen: entry.chosen,
      sort: entry.sort,
      places: entry.response?.places ?? [],
      distanceMode: entry.response?.distanceMode ?? 'radius',
    })
    setIsHistoryView(true)
    setHistoryViewTimestamp(entry.timestamp)
    setHistoryOpen(false)
    setSheetOpen(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleToggleFavorite = useCallback(
    async (id: string) => {
      const result = await toggleHistoryFavorite(id)
      if (!result.ok) pushNotice('즐겨찾기 변경에 실패했어요', 'warning')
      await refreshHistory()
    },
    [pushNotice, refreshHistory],
  )

  // ---------------------------------------------------------------------
  // 명령창 칩 줄: 에코 칩 -> 결과 조정 칩(answer.suggestions). 추천(SearchRecommendChip)은
  // "카드" 대접이 필요해 별도 줄로 dock 위에 둔다(발주서 3-2 "추천 카드").
  // ---------------------------------------------------------------------
  const chipItems: SearchChipRowItem[] = useMemo(() => {
    const echoItems = buildEchoChipItems(turn.echoChips)
    const suggestionItems = (turn.answer?.suggestions ?? []).map((s, i) => ({
      id: `sugg-${i}-${s}`,
      label: s,
      onSelect: () => sendMessage(s),
    }))
    return [...echoItems, ...suggestionItems]
  }, [turn.echoChips, turn.answer, sendMessage])

  const bubble = useMemo(() => computeAgentBubble(turn.stages, turn.answer?.summary ?? null), [turn.stages, turn.answer])

  const lookAt = useMemo(() => {
    if (!deckOpen) return null
    const rect = deckSlotRef.current?.getBoundingClientRect()
    if (!rect) return null
    return { x: rect.left + rect.width / 2 + dragDx, y: rect.top + rect.height / 3 }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dragDx, topCardId, deckOpen])

  // 찜한 카드가 실제로 날아갈 자리 — 근사값이 아니라 진짜 ResultsLikeZone(넓음/중간) 또는
  // 시트 손잡이(좁음, 시트 닫힘) 요소를 찾는다(수정 발주 2단계).
  const getLikeTargetRect = useCallback((): DOMRect | null => {
    if (isNarrow && !sheetOpen) {
      const grabber = document.querySelector<HTMLElement>('button[aria-label="목록 열기"]')
      return grabber?.getBoundingClientRect() ?? null
    }
    const likeZone = listPanelRef.current?.querySelector<HTMLElement>('section')
    return likeZone?.getBoundingClientRect() ?? listPanelRef.current?.getBoundingClientRect() ?? null
  }, [isNarrow, sheetOpen])

  const hasResults = Boolean(displayResponse) && places.length > 0

  // ---------------------------------------------------------------------
  // 렌더 — 슬롯별 조립
  // ---------------------------------------------------------------------

  // 답변 전 작업 무대(하린 지시 2026-09-27): 질문을 보낸 뒤 답변이 오기 전까지 캐릭터를 크게
  // 띄운다. 사용자가 카드를 열면(지도를 쓰기 시작하면) 비켜 주고 명령창 위 작은 자리로 돌아간다.
  const blockingError = turn.errors.understand ?? turn.errors.search ?? turn.errors.route
  const showWorkStage =
    turn.phase === 'working' && !turn.answer && !turn.clarify && !deckOpen && !(blockingError && !response)
  const planLabel = useMemo(() => {
    const labels = turn.echoChips.filter((c) => c.kind === 'place' || c.kind === 'route' || c.kind === 'category').map((c) => c.text)
    return labels.slice(0, 2).join(' · ') || null
  }, [turn.echoChips])

  // 답변이 와서 작업 무대가 치워지면(사용자가 카드를 연 게 아니라면) 결과에 다시 맞춘다.
  const prevWorkStageRef = useRef(false)
  useEffect(() => {
    if (prevWorkStageRef.current && !showWorkStage && !deckOpen && response) setRefitTick((t) => t + 1)
    prevWorkStageRef.current = showWorkStage
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showWorkStage])

  // 작업 무대가 떠 있는 채로 결과에 맞출 때만 그 높이를 아래 여백에 더한다(지도에 걸어 두지 않음).
  const fitObstaclePadding = useMemo(() => {
    if (!showWorkStage || !deckSlotRect || !dockSlotRect || deckSlotRect.height === 0) return undefined
    return { bottom: Math.max(0, dockSlotRect.top - deckSlotRect.top) }
  }, [showWorkStage, deckSlotRect, dockSlotRect])

  /** 가운데 자리에 "사용자가 고른 것" — 마커·목록 줄을 눌렀을 때만 뜬다. */
  function renderDeckContent(): ReactNode {
    if (!response) return null
    if (results.chosen) {
      const place = placesById.get(results.chosen)
      if (!place) return null
      return (
        <>
          <PlaceChosenCard
            place={place}
            onBackToShortlist={() => results.unchoose()}
            onOpenGuide={place.provider === 'google' && turn.guide.status === 'idle' ? () => void handleOpenGuide() : undefined}
          />
          {place.provider === 'google' ? renderReviewEvidence(place.id) : null}
        </>
      )
    }

    if (results.queue.length > 0) {
      return (
        <>
          <ResultsSwipeDeck
            places={placesWithDeviation}
            queue={results.queue}
            order={results.order}
            fan={Boolean(results.cluster)}
            clusterCount={results.cluster?.memberIds.length}
            onCloseFan={handleCloseClusterFan}
            onLike={(id) => results.like(id)}
            onPass={(id) => results.pass(id)}
            onTopChange={setTopCardId}
            getLikeTargetRect={getLikeTargetRect}
            onDragProgress={setDragDx}
            distributionCtx={distributionCtx}
            distanceMethod={response.meta.distanceMethod}
            notesByPlaceId={notesByPlaceId}
            evidenceByPlaceId={evidenceByPlaceId}
            awaitingNote={!turn.answer}
            size={isNarrow ? 'sm' : 'md'}
            swipeRequest={swipeRequest}
          />
          <ResultsDeckActions
            remaining={results.queue.length}
            likedCount={results.liked.length}
            onPass={() => topCardId && setSwipeRequest((r) => ({ id: topCardId, dir: -1, seq: (r?.seq ?? 0) + 1 }))}
            onLike={() => topCardId && setSwipeRequest((r) => ({ id: topCardId, dir: 1, seq: (r?.seq ?? 0) + 1 }))}
            onOpenLikes={() => setSheetOpen(true)}
          />
        </>
      )
    }

    return (
      <PlaceShortlist
        places={results.liked.map((id) => placesById.get(id)).filter((p): p is NonNullable<typeof p> => Boolean(p))}
        onChoose={(id) => results.choose(id)}
        onBackToDeck={() => results.reopenQueue()}
      />
    )
  }

  function renderDeckSlot(): ReactNode {
    if (turn.clarify) {
      return (
        <SearchClarifyCard
          clarify={turn.clarify}
          onSelectGeolocation={handleClarifyGeolocation}
          onRequestInput={handleClarifyRequestInput}
          busy={turn.phase === 'working'}
        />
      )
    }

    if (blockingError && !response) {
      return <AnswerErrorCard error={blockingError} onRetry={turn.message ? () => sendMessage(turn.message!) : undefined} />
    }

    if (!response && turn.phase === 'idle' && !turn.turnId) {
      return <SearchStarterChips onSelect={sendMessage} />
    }

    return (
      <>
        <AnimatePresence initial={false}>
          {showWorkStage ? (
            <motion.div
              key="work-stage"
              className="flex flex-col items-center"
              initial={{ opacity: 0, scale: 0.9, y: 24 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              // 명령창 위 작은 자리로 들어가듯 작아지며 사라진다.
              exit={{ opacity: 0, scale: 0.5, y: 80, transition: { duration: readMotionDurationMs(TOP_CARD_PAN_DURATION_MS) / 1000 } }}
              transition={{ duration: readMotionDurationMs(TOP_CARD_PAN_DURATION_MS) / 1000 }}
            >
              <AgentWorkStage
                stages={turn.stages}
                planLabel={planLabel}
                placesCount={response ? response.places.length : null}
                recommendationsCount={turn.recommendations.length}
                compact={isNarrow}
                // 팁은 장소가 오기 전(지도에 아직 볼 것이 없을 때)만 — 장소가 오면 무대를 낮춰 마커 자리를 넓힌다.
                footer={isNarrow || response ? undefined : <AgentTipCard />}
              />
            </motion.div>
          ) : null}
        </AnimatePresence>

        {deckOpen && response ? (
          <div ref={deckScope} className="flex flex-col items-center gap-s">
            <div className="flex w-full justify-end">
              <Button variant="glass" size="icon" className="rounded-full" aria-label="카드 닫기 (Esc)" title="카드 닫기 (Esc)" onClick={closeDeck}>
                <X aria-hidden />
              </Button>
            </div>
            {renderDeckContent()}
          </div>
        ) : null}

        {/* 평소에는 가운데를 비워 두고(마커만), 처음부터 넘겨 보고 싶은 사람을 위한 입구 하나만 둔다. */}
        {!deckOpen && !showWorkStage && hasResults && response && results.order.length > 0 ? (
          <Button variant="glass" className="rounded-full" onClick={() => openDeckAt(results.chosen ?? results.queue[0] ?? results.order[0])}>
            {results.chosen ? '결정한 곳 카드 보기' : `카드로 넘겨 보기 · ${results.queue.length}곳 남음`}
          </Button>
        ) : null}
      </>
    )
  }

  function renderListSlot(): ReactNode {
    const rows: ResultsListPanelRow[] = results.order.flatMap((id, i) => {
      const place = placesById.get(id)
      if (!place) return []
      const status: ResultsListRowStatus =
        results.chosen === id ? 'chosen' : results.liked.includes(id) ? 'liked' : results.passed.includes(id) ? 'passed' : null
      const distance = formatPlaceDistance(place, displayResponse?.meta.distanceMethod)
      return [
        {
          id,
          index: i + 1,
          displayName: place.displayName,
          categoryName: place.detailCategory || place.categoryGroupName,
          distanceText: distance?.text ?? null,
          status,
          isTop: results.queue[0] === id,
        },
      ]
    })

    const likedPlaces: LikedPlace[] = results.liked.flatMap((id) => {
      const p = placesById.get(id)
      return p ? [{ id, displayName: p.displayName }] : []
    })

    return (
      <div
        ref={listPanelRef}
        data-slot="list"
        className="pointer-events-auto h-full"
        style={{
          opacity: isStaleResults ? 0.55 : 1,
          transition: 'opacity 0.2s ease',
          ...(isNarrow
            ? { maxHeight: `calc(${narrowListMaxHeightPx}px - env(safe-area-inset-bottom))`, overflowY: 'auto' as const }
            : {}),
        }}
      >
        <ResultsListPanel
          totalCount={displayResponse?.places.length ?? 0}
          sort={results.sort}
          onSortChange={(sort) => results.setSort(sort)}
          showRatingSort={displayResponse?.places.some((p) => p.rating != null) ?? false}
          routeSummarySlot={
            displayResponse?.route ? (
              <RouteSummary route={displayResponse.route} deviation={toRouteSummaryDeviation(chosenPlace, chosenDeviation)} />
            ) : undefined
          }
          collapsed={listCollapsed}
          onToggleCollapse={() => setListCollapsed((v) => !v)}
          rows={rows}
          onSelectRow={handleSelectListRow}
          likedPlaces={likedPlaces}
          onChooseLiked={(id) => results.choose(id)}
          staleVeil={
            isHistoryView && historyViewTimestamp ? (
              <ResultsStaleVeil
                relativeTime={formatRelativeTime(historyViewTimestamp)}
                onResend={() => turn.message && sendMessage(turn.message)}
              />
            ) : undefined
          }
          // 좁은 화면: 바깥(data-slot="list") max-height에 꽉 채워, 안의 ScrollArea(머리줄
          // 고정 + 줄만 스크롤)가 넓은/중간 화면과 같은 방식으로 동작하게 한다.
          className={isNarrow ? 'h-full' : undefined}
        />
      </div>
    )
  }

  const grabberLabel = displayResponse ? `결과 ${displayResponse.places.length} · 찜 ${results.liked.length}` : '결과 없음'

  return (
    <div className="relative h-dvh w-dvw overflow-hidden">
      <MapInstanceContext.Provider value={mapInstance}>
        <MapStage
          focus={focus}
          fitPoints={fitPoints}
          padding={mapPadding}
          fitObstaclePadding={fitObstaclePadding}
          onMapReady={setMapInstance}
          onMapClick={deckOpen ? closeDeck : undefined}
        >
          {anchorFallback ? <MapLayerAnchorPin lat={anchorFallback.lat} lng={anchorFallback.lng} label={anchorFallback.name} /> : null}
          {displayResponse?.route ? (
            <MapLayerDestinationPin
              lat={displayResponse.route.destination.lat}
              lng={displayResponse.route.destination.lng}
              label={displayResponse.route.destination.name}
            />
          ) : displayResponse?.searchParams.destination ? (
            <MapLayerDestinationPin
              lat={displayResponse.searchParams.destination.lat}
              lng={displayResponse.searchParams.destination.lng}
              label={displayResponse.searchParams.destination.name}
            />
          ) : null}
          {displayResponse?.route && displayResponse.route.decodedPoints.length >= 2 ? (
            <MapLayerRouteLine points={displayResponse.route.decodedPoints} stale={isStaleResults} />
          ) : null}
          {displayResponse && !displayResponse.route && displayResponse.meta.strategyUsed === 'radius' && anchorFallback ? (
            <MapLayerRadiusRing center={anchorFallback} radiusMeters={displayResponse.searchParams.radius} stale={isStaleResults} />
          ) : null}
          {chosenPlace?.lat != null && chosenPlace?.lng != null && chosenDeviation ? (
            <MapLayerDeviationLine
              from={{ lat: chosenPlace.lat, lng: chosenPlace.lng }}
              to={chosenDeviation.point}
              distanceMeters={chosenDeviation.distanceMeters}
            />
          ) : null}
          {markerGroups.map((group) => {
            if (group.members.length > 1) {
              const key = group.members
                .map((m) => m.id)
                .sort()
                .join('|')
              return (
                <MapLayerClusterMarker
                  key={key}
                  lat={group.lat}
                  lng={group.lng}
                  count={group.members.length}
                  stale={isStaleResults}
                  onOpen={() => handleOpenClusterMarker(group.members.map((m) => m.id))}
                />
              )
            }
            const member = group.members[0]
            const place = placesById.get(member.id)
            if (!place) return null
            const orderIndex = results.order.indexOf(member.id)
            return (
              <MapLayerPlaceMarker
                key={member.id}
                place={place}
                lat={member.lat}
                lng={member.lng}
                number={orderIndex >= 0 ? orderIndex + 1 : null}
                state={markerStateFor(member.id)}
                stale={isStaleResults}
                onSelect={handleSelectMarker}
              />
            )
          })}
        </MapStage>

        <ShellOverlayFrame
          understood={<SearchUnderstoodPill understood={turn.understood} loading={turn.phase === 'working' && !turn.understood && !turn.clarify} />}
          controls={
            <div data-slot="controls" className="flex flex-col items-end gap-float-gap">
              <div className="flex flex-col gap-xs">
                <MapControlZoom hidden={isNarrow} />
                {/* padding은 넘기지 않는다 — 떠 있는 모듈 여백은 지도에 이미 걸려 있어(MapStage setPadding)
                    여기서 또 더하면 두 번 쌓인다(2026-09-25 여백 겹침과 같은 문제). */}
                <MapControlFitResults points={fitPoints ?? []} />
                <MapControlMyLocation onLocate={setLastKnownLocation} onError={(msg) => pushNotice(msg, 'warning')} />
                <ShellThemeToggle />
              </div>
              {!isNarrow ? <ShellBudgetBadge budget={turn.budget} /> : null}

              {/* 가이드 진행/완료 알림과 목 모드 표시 — 화면(screens) 밖에서 fixed로 뜨우지
                  않고 이 ControlSlot(그리드 흐름) 안에 둔다(수정 발주 2단계 "상대좌표 위반").
                  A의 ShellOverlayFrame에 전용 notice 슬롯이 생기면 그쪽으로 옮긴다. */}
              {turn.guide.status === 'running' || (turn.guide.guide && !guideViewOpen) ? (
                <div className="w-[min(16rem,80vw)]">
                  {turn.guide.status === 'running' && activeGuideStage ? (
                    <GuideProgress
                      stage={activeGuideStage.stage}
                      message={activeGuideStage.info.message}
                      progress={activeGuideStage.info.progress}
                      elapsedSeconds={guideElapsedSeconds}
                      estimatedSeconds={turn.guide.estimatedSeconds ?? undefined}
                      error={turn.guide.error ? { stage: 'guide.write', message: turn.guide.error, recoverable: true } : null}
                    />
                  ) : null}
                  {turn.guide.guide ? (
                    <Button className="mt-s w-full" onClick={() => setGuideViewOpen(true)}>
                      가이드가 다 됐어요 — 보기
                    </Button>
                  ) : null}
                </div>
              ) : null}

              {mockFlow ? (
                // 좁은 화면(수정 발주 2단계 검증에서 재현): 이 칩이 전체 이름을 다 보여주면
                // ControlSlot(오른쪽 정렬, 내용 폭만큼 왼쪽으로 자란다)이 화면 절반 가까이
                // 넓어져 지도 마커를 가렸다. 좁은 화면은 짧게, title로 전체 이름을 남긴다.
                <div
                  className="max-w-[9rem] truncate rounded-chip border px-2 py-1 text-caption2"
                  style={{ borderColor: 'var(--color-separator)', backgroundColor: 'var(--color-background-tertiary)', color: 'var(--color-label-secondary)' }}
                  title={`${mockFlow} (×${getMockSpeedFromUrl()})`}
                >
                  {isNarrow ? `🧪 ×${getMockSpeedFromUrl()}` : `🧪 ${mockFlow} (×${getMockSpeedFromUrl()})`}
                </div>
              ) : null}
            </div>
          }
          list={renderListSlot()}
          deck={
            <div ref={deckSlotRef} data-slot="deck" className="flex flex-col items-center gap-s">
              {renderDeckSlot()}
            </div>
          }
          dock={
            <div ref={dockSlotRef} data-slot="dock" className="flex flex-col gap-s">
              <SearchDock
                grabber={hasResults ? { label: grabberLabel, open: sheetOpen, onToggle: () => setSheetOpen((v) => !v) } : undefined}
                aboveSlot={
                  turn.recommendations.length > 0 ? (
                    <div className="flex gap-xs overflow-x-auto pb-xs" style={{ scrollbarWidth: 'none' }}>
                      {turn.recommendations.map((r) => (
                        <SearchRecommendChip key={r.query} recommendation={r} onSelect={sendMessage} />
                      ))}
                    </div>
                  ) : undefined
                }
                chips={chipItems}
                chipsEmptyHint={chipItems.length === 0 ? '무엇을 찾을지 말해보세요 — 위치를 함께 말하면 더 잘 찾아요' : undefined}
                value={inputValue}
                onChange={setInputValue}
                onSubmit={handleSubmit}
                onOpenHistory={() => setHistoryOpen(true)}
                busy={turn.phase === 'working'}
                agentSlot={
                  <AgentStage
                    stages={turn.stages}
                    bubble={bubble}
                    onBubbleClick={bubble?.clickable ? () => setAnswerSheetOpen(true) : undefined}
                    lookAt={lookAt}
                    primarySize={isNarrow ? 'lg-sm' : 'lg'}
                    away={showWorkStage}
                  />
                }
              />
            </div>
          }
          listCollapsed={isNarrow ? false : listCollapsed}
          sheetOpen={sheetOpen}
          hasResults={hasResults}
        />
      </MapInstanceContext.Provider>

      <ShellNotice notices={notices} onDismiss={dismissNotice} />

      <HistoryPanel
        entries={historyEntries}
        open={historyOpen}
        onOpenChange={setHistoryOpen}
        onExpand={(id) => void handleExpandHistory(id)}
        onToggleFavorite={(id) => void handleToggleFavorite(id)}
        onResend={(message) => {
          setHistoryOpen(false)
          sendMessage(message)
        }}
        saveError={historySaveError}
        budget={isNarrow ? turn.budget : undefined}
      />

      {turn.answer ? (
        <AnswerSheet
          answer={turn.answer}
          placesCount={places.length}
          open={answerSheetOpen}
          onOpenChange={setAnswerSheetOpen}
          onSelectSuggestion={sendMessage}
        />
      ) : null}

      <Dialog open={guideDialogOpen} onOpenChange={setGuideDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>여행 가이드</DialogTitle>
          </DialogHeader>
          {turn.guide.preview ? (
            <GuideCostConfirm
              placesCount={turn.guide.preview.placesCount}
              estimatedCost={turn.guide.preview.estimatedCost}
              onConfirm={() => void handleConfirmGuide()}
              onCancel={() => setGuideDialogOpen(false)}
            />
          ) : null}
        </DialogContent>
      </Dialog>

      <Sheet open={guideViewOpen} onOpenChange={setGuideViewOpen}>
        <SheetContent side={isNarrow ? 'bottom' : 'right'} className={isNarrow ? 'h-[85vh]' : 'w-full sm:max-w-lg'}>
          <SheetHeader>
            <SheetTitle>여행 가이드</SheetTitle>
          </SheetHeader>
          <ScrollArea className="min-h-0 flex-1 px-l pb-l">
            {turn.guide.guide ? <GuideView guide={turn.guide.guide} places={places} onClose={() => setGuideViewOpen(false)} /> : null}
          </ScrollArea>
        </SheetContent>
      </Sheet>
    </div>
  )
}
