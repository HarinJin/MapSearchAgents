// 지도 화면 조립. docs/frontend-build-spec.md 4절 배치 + docs/wireframe-2026-09-24.md 0·3·5절
// 동작 + web/wireframes/map-shell.html의 실제 조작을 부품(components/*)으로 그대로 잇는다.
// 이 파일은 서버·목을 직접 부르지 않는다(lib/api/client.ts가 고른 client는 store가 쓴다) —
// 여기서는 store 두 개(turnStore·resultsStore)와 부품을 엮는 배선만 한다.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { getMockFlowFromUrl, getMockSpeedFromUrl } from '@/lib/api/client'
import { getReviews } from '@/lib/api/reviewsClient'
import { attachRouteDeviation, computeFitContentPoints, computeMarkerPositions } from '@/lib/geo'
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
  runSelfCheckReport,
  toClientCheck,
  useErrorLogStore,
} from '@/lib/self-check'
import { useResultsStore } from '@/lib/store/resultsStore'
import { useTurnStore } from '@/lib/store/turnStore'

import { AgentStage } from '@/components/agent/AgentStage'
import { AgentTipCard } from '@/components/agent/AgentTipCard'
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
import { readCssVarNumber } from '@/components/map-layer/cssVar'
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
import { ShellSkeleton } from '@/components/shell/ShellSkeleton'

import {
  buildConditionLabelMap,
  buildEchoChipItems,
  buildEvidenceByPlaceId,
  buildNotesByPlaceId,
  computeAgentBubble,
  computeChosenDeviation,
  RENDERED_PLACE_FIELDS,
  toRouteSummaryDeviation,
  useElapsedSeconds,
  useIsNarrow,
} from './mapScreen.helpers'

import type { ResultsListPanelRow } from '@/components/results/ResultsListPanel'
import type { ResultsListRowStatus } from '@/components/results/ResultsListRow'
import type { PlaceMarkerState } from '@/components/map-layer/MapLayerPlaceMarker'
import type { MapStageFocus, MapStagePadding } from '@/components/map-layer/MapStage'
import type { SearchChipRowItem } from '@/components/search/SearchChipRow'
import type { ReviewEvidenceStatus } from '@/components/place/PlaceReviewEvidence'
import type { ShellNoticeItem, ShellNoticeTone } from '@/components/shell/ShellNotice'
import type { ClarifyOption, ErrorData, ReviewsResponse } from '@/lib/api/types'
import type { LatLng } from '@/lib/geo'
import type { HistoryEntry, HistoryTurnKind } from '@/lib/history'
import type { Map as MaplibreMap } from 'maplibre-gl'
import type { ReactNode } from 'react'

const GUIDE_STAGE_ORDER = ['guide.collect', 'guide.write', 'guide.page'] as const
type LikedPlace = { id: string; displayName: string }

export function MapScreen() {
  const isNarrow = useIsNarrow()
  const turn = useTurnStore()
  const results = useResultsStore()
  const capturedErrors = useErrorLogStore((s) => s.errors)

  const mockFlow = getMockFlowFromUrl()

  // ---------------------------------------------------------------------
  // 화면 전용 상태(store에 안 두는 것 — 순수 UI 상태)
  // ---------------------------------------------------------------------
  const [inputValue, setInputValue] = useState('')
  const [sheetOpen, setSheetOpen] = useState(false)
  const [listCollapsed, setListCollapsed] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [answerSheetOpen, setAnswerSheetOpen] = useState(false)
  const [historyEntries, setHistoryEntries] = useState<HistoryEntry[]>([])
  const [historySaveError, setHistorySaveError] = useState<string | null>(null)
  const [isHistoryView, setIsHistoryView] = useState(false)
  const [historyViewTimestamp, setHistoryViewTimestamp] = useState<number | null>(null)
  const [notices, setNotices] = useState<ShellNoticeItem[]>([])
  const [mapInstance, setMapInstance] = useState<MaplibreMap | null>(null)
  const [manualFocus, setManualFocus] = useState<MapStageFocus | null>(null)
  const [lastKnownLocation, setLastKnownLocation] = useState<LatLng | null>(null)
  const [dragDx, setDragDx] = useState(0)
  const [topCardId, setTopCardId] = useState<string | null>(null)
  const [guideDialogOpen, setGuideDialogOpen] = useState(false)
  const [guideStartedAt, setGuideStartedAt] = useState<number | null>(null)
  const [guideViewOpen, setGuideViewOpen] = useState(false)
  const [reviewStatusByPlace, setReviewStatusByPlace] = useState<Record<string, ReviewEvidenceStatus>>({})
  const [reviewDataByPlace, setReviewDataByPlace] = useState<Record<string, ReviewsResponse>>({})
  const [reviewErrorByPlace, setReviewErrorByPlace] = useState<Record<string, string>>({})

  const listPanelRef = useRef<HTMLDivElement>(null)
  const savedHistoryTurnIdRef = useRef<string | null>(null)
  const notifiedErrorsRef = useRef(new Set<string>())
  const lastNotifiedCapturedErrorCount = useRef(0)

  const response = turn.response
  const places = response?.places ?? []

  // ---------------------------------------------------------------------
  // 파생 데이터
  // ---------------------------------------------------------------------
  const placesWithDeviation = useMemo(
    () => attachRouteDeviation(places, response?.route?.decodedPoints),
    [places, response?.route],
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
    () => computeChosenDeviation(chosenPlace, response?.route ?? null),
    [chosenPlace, response?.route],
  )

  const anchorFallback = useMemo(
    () => (response ? resolveAnchorWithFallback(response.searchParams.location, response.places) : null),
    [response],
  )

  const markerPoints = useMemo(
    () =>
      placesWithDeviation
        .filter((p) => p.lat != null && p.lng != null)
        .map((p) => ({ id: p.id, lat: p.lat as number, lng: p.lng as number })),
    [placesWithDeviation],
  )
  const markerPositions = useMemo(() => computeMarkerPositions(markerPoints, 20), [markerPoints])

  // fitPoints는 진짜 새 검색(placesRevision)에서만 다시 계산한다 — 가이드의 enriched 병합처럼
  // 좌표는 그대로인 갱신에 매번 지도를 다시 맞추지 않는다.
  const fitPoints = useMemo(() => {
    if (!response) return null
    const { points } = computeFitContentPoints({
      places: markerPoints,
      route: response.route ? { decodedPoints: response.route.decodedPoints } : null,
      anchor: anchorFallback ? { lat: anchorFallback.lat, lng: anchorFallback.lng } : null,
      radius: response.searchParams.radius,
      strategyUsed: response.meta.strategyUsed,
    })
    return points.length ? points : null
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turn.placesRevision])

  const focus: MapStageFocus | null = manualFocus ?? (turn.mapFocus ? { lat: turn.mapFocus.lat, lng: turn.mapFocus.lng } : null)

  const mapPadding: MapStagePadding = useMemo(
    () => ({
      top: 72,
      right: readCssVarNumber('--size-hit-min', 44) + 24,
      bottom: isNarrow ? 240 : 220,
      left: isNarrow || listCollapsed ? 0 : readCssVarNumber('--size-list-w', 340) + 16,
    }),
    [isNarrow, listCollapsed],
  )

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
  // 자가 점검(발주서 7절): 새 결과가 그려질 때마다 필수 필드·개수·경로선을 확인해 보고한다
  // ---------------------------------------------------------------------
  useEffect(() => {
    if (!response || !turn.turnId) return
    const fieldChecks = checkRequiredPlaceFields(response.places)
    const missingCount = fieldChecks.filter((f) => f.missing.length > 0).length
    const countResult = checkResultCounts(
      response.places,
      results.order.length,
      response.places.filter((p) => p.lat != null && p.lng != null).length,
    )
    const routeResult = checkRouteRendered(Boolean(response.route), Boolean(response.route && response.route.decodedPoints.length >= 2))

    const checks = [
      toClientCheck('required-fields-missing', 0, missingCount),
      toClientCheck('card-count', countResult.expectedCards, countResult.actualCards),
      toClientCheck('marker-count', countResult.expectedMarkers, countResult.actualMarkers),
      toClientCheck('route-rendered', true, routeResult.ok),
    ]
    const errors: string[] = []
    if (missingCount > 0) errors.push('일부 장소에 필수 필드(id/lat/lng/placeUrl)가 빠졌어요')
    if (!countResult.ok) errors.push('카드·마커 개수가 장소 수와 달라요')
    if (!routeResult.ok) errors.push('경로가 있는데 경로선이 그려지지 않았어요')

    if (import.meta.env.DEV && response.places[0]) {
      const received = extractPresentFields(response.places[0] as unknown as Record<string, unknown>)
      const coverage = computeDisplayCoverage(received, RENDERED_PLACE_FIELDS)
      if (coverage.missing.length) {
        // eslint-disable-next-line no-console
        console.warn('[self-check] 화면에 안 그린 필드', coverage.missing)
      }
    }

    void runSelfCheckReport({ turnId: turn.turnId, page: window.location.pathname, checks, errors, devMode: import.meta.env.DEV })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turn.placesRevision])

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
      void turn.startTurn({
        message,
        session: turn.session ?? undefined,
        clientLocation: lastKnownLocation ?? undefined,
      })
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [turn.session, lastKnownLocation],
  )

  const handleSubmit = useCallback(() => sendMessage(inputValue), [inputValue, sendMessage])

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

  const handleClarifySubmitInput = useCallback(
    (text: string, option: ClarifyOption) => {
      const replyTo = turn.turnId ?? undefined
      setIsHistoryView(false)
      void turn.startTurn({ message: text, session: turn.session ?? undefined, replyTo, clarifyOption: option.type })
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [turn.turnId, turn.session],
  )

  // ---------------------------------------------------------------------
  // 지도 마커 상호작용
  // ---------------------------------------------------------------------
  const handleSelectMarker = useCallback(
    (placeId: string) => {
      results.selectRow(placeId)
      const place = placesById.get(placeId)
      if (place?.lat != null && place?.lng != null) setManualFocus({ lat: place.lat, lng: place.lng })
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [placesById],
  )

  const handleOpenClusterMarker = useCallback(
    (memberIds: string[]) => {
      if (results.chosen || results.cluster) return
      results.openCluster(memberIds.join('|'), memberIds)
      const first = placesById.get(memberIds[0])
      if (first?.lat != null && first?.lng != null) {
        setManualFocus({ lat: first.lat, lng: first.lng, zoom: Math.min(18, (mapInstance?.getZoom() ?? 14) + 3) })
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [placesById, mapInstance, results.chosen, results.cluster],
  )

  const handleCloseClusterFan = useCallback(() => {
    results.closeCluster()
    setManualFocus(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleSelectListRow = useCallback(
    (id: string) => {
      results.selectRow(id)
      if (isNarrow) setSheetOpen(false)
      const place = placesById.get(id)
      if (place?.lat != null && place?.lng != null) setManualFocus({ lat: place.lat, lng: place.lng })
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isNarrow, placesById],
  )

  function markerStateFor(id: string): PlaceMarkerState {
    if (results.chosen === id) return 'chosen'
    if (results.passed.includes(id)) return 'passed'
    if (results.liked.includes(id)) return 'liked'
    if (results.queue[0] === id) return 'top'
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

  const deckRef = useRef<HTMLDivElement>(null)
  const lookAt = useMemo(() => {
    const rect = deckRef.current?.getBoundingClientRect()
    if (!rect) return null
    return { x: rect.left + rect.width / 2 + dragDx, y: rect.top + rect.height / 3 }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dragDx, topCardId])

  const getLikeTargetRect = useCallback(
    () => (isNarrow && !sheetOpen ? null : listPanelRef.current?.getBoundingClientRect() ?? null),
    [isNarrow, sheetOpen],
  )

  // ---------------------------------------------------------------------
  // 렌더 — 슬롯별 조립
  // ---------------------------------------------------------------------

  function renderDeckSlot(): ReactNode {
    if (turn.clarify) {
      return (
        <SearchClarifyCard
          clarify={turn.clarify}
          onSelectGeolocation={handleClarifyGeolocation}
          onSubmitInput={handleClarifySubmitInput}
          busy={turn.phase === 'working'}
        />
      )
    }

    const blockingError = turn.errors.understand ?? turn.errors.search ?? turn.errors.route
    if (blockingError && !response) {
      return <AnswerErrorCard error={blockingError} onRetry={turn.message ? () => sendMessage(turn.message!) : undefined} />
    }

    if (!response) {
      if (turn.phase === 'idle' && !turn.turnId) {
        return <SearchStarterChips onSelect={sendMessage} />
      }
      return (
        <div className="flex flex-col items-center gap-s">
          <ShellSkeleton variant="card" />
          <AgentTipCard />
        </div>
      )
    }

    if (results.chosen) {
      const place = placesById.get(results.chosen)
      if (!place) return null
      return (
        <div className="flex flex-col items-center gap-s">
          <PlaceChosenCard
            place={place}
            onBackToShortlist={() => results.unchoose()}
            onOpenGuide={place.provider === 'google' && turn.guide.status === 'idle' ? () => void handleOpenGuide() : undefined}
          />
          {place.provider === 'google' ? renderReviewEvidence(place.id) : null}
        </div>
      )
    }

    if (results.queue.length > 0) {
      return (
        <div ref={deckRef} className="flex flex-col items-center gap-s">
          <ResultsSwipeDeck
            places={placesWithDeviation}
            queue={results.queue}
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
            size={isNarrow ? 'sm' : 'md'}
          />
          <ResultsDeckActions
            remaining={results.queue.length}
            likedCount={results.liked.length}
            onPass={() => topCardId && results.pass(topCardId)}
            onLike={() => topCardId && results.like(topCardId)}
            onOpenLikes={() => setSheetOpen(true)}
          />
        </div>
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

  function renderListSlot(): ReactNode {
    const rows: ResultsListPanelRow[] = results.order.flatMap((id, i) => {
      const place = placesById.get(id)
      if (!place) return []
      const status: ResultsListRowStatus =
        results.chosen === id ? 'chosen' : results.liked.includes(id) ? 'liked' : results.passed.includes(id) ? 'passed' : null
      const distance = formatPlaceDistance(place, response?.meta.distanceMethod)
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
      <div ref={listPanelRef} className="pointer-events-auto h-full">
        <ResultsListPanel
          totalCount={response?.places.length ?? 0}
          sort={results.sort}
          onSortChange={(sort) => results.setSort(sort)}
          showRatingSort={response?.places.some((p) => p.rating != null) ?? false}
          routeSummarySlot={
            response?.route ? (
              <RouteSummary route={response.route} deviation={toRouteSummaryDeviation(chosenPlace, chosenDeviation)} />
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
        />
      </div>
    )
  }

  const grabberLabel = response ? `결과 ${response.places.length} · 찜 ${results.liked.length}` : '결과 없음'

  return (
    <div className="relative h-dvh w-dvw overflow-hidden">
      <MapInstanceContext.Provider value={mapInstance}>
        <MapStage
          focus={focus}
          fitPoints={fitPoints}
          padding={mapPadding}
          onMapReady={setMapInstance}
        >
          {anchorFallback ? <MapLayerAnchorPin lat={anchorFallback.lat} lng={anchorFallback.lng} label={anchorFallback.name} /> : null}
          {response?.route ? (
            <MapLayerDestinationPin lat={response.route.destination.lat} lng={response.route.destination.lng} label={response.route.destination.name} />
          ) : response?.searchParams.destination ? (
            <MapLayerDestinationPin
              lat={response.searchParams.destination.lat}
              lng={response.searchParams.destination.lng}
              label={response.searchParams.destination.name}
            />
          ) : null}
          {response?.route && response.route.decodedPoints.length >= 2 ? <MapLayerRouteLine points={response.route.decodedPoints} /> : null}
          {response && !response.route && response.meta.strategyUsed === 'radius' && anchorFallback ? (
            <MapLayerRadiusRing center={anchorFallback} radiusMeters={response.searchParams.radius} />
          ) : null}
          {chosenPlace?.lat != null && chosenPlace?.lng != null && chosenDeviation ? (
            <MapLayerDeviationLine
              from={{ lat: chosenPlace.lat, lng: chosenPlace.lng }}
              to={chosenDeviation.point}
              distanceMeters={chosenDeviation.distanceMeters}
            />
          ) : null}
          {Object.entries(markerPositions).map(([id, pos]) => {
            const place = placesById.get(id)
            if (!place) return null
            if (pos.clusterSize > 1) {
              return (
                <MapLayerClusterMarker
                  key={id}
                  lat={pos.lat}
                  lng={pos.lng}
                  count={pos.clusterSize}
                  onOpen={() => handleOpenClusterMarker(pos.clusterMembers.map((m) => m.id))}
                />
              )
            }
            const orderIndex = results.order.indexOf(id)
            return (
              <MapLayerPlaceMarker
                key={id}
                place={place}
                lat={pos.lat}
                lng={pos.lng}
                number={orderIndex >= 0 ? orderIndex + 1 : null}
                state={markerStateFor(id)}
                onSelect={handleSelectMarker}
              />
            )
          })}
        </MapStage>

        <ShellOverlayFrame
          understood={<SearchUnderstoodPill understood={turn.understood} loading={turn.phase === 'working' && !turn.understood && !turn.clarify} />}
          controls={
            <div className="flex flex-col items-end gap-float-gap">
              <div className="flex flex-col gap-xs">
                <MapControlZoom hidden={isNarrow} />
                <MapControlFitResults points={fitPoints ?? []} padding={mapPadding} />
                <MapControlMyLocation onLocate={setLastKnownLocation} onError={(msg) => pushNotice(msg, 'warning')} />
              </div>
              {!isNarrow ? <ShellBudgetBadge budget={turn.budget} /> : null}
            </div>
          }
          list={renderListSlot()}
          deck={renderDeckSlot()}
          dock={
            <div className="flex flex-col gap-s">
              {turn.recommendations.length > 0 ? (
                <div className="flex gap-xs overflow-x-auto pb-xs pl-[var(--size-char-sm)]" style={{ scrollbarWidth: 'none' }}>
                  {turn.recommendations.map((r) => (
                    <SearchRecommendChip key={r.query} recommendation={r} onSelect={sendMessage} />
                  ))}
                </div>
              ) : null}
              <SearchDock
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
                  />
                }
              />
            </div>
          }
          listCollapsed={isNarrow ? false : listCollapsed}
          sheetOpen={sheetOpen}
          onSheetOpenChange={setSheetOpen}
          grabberLabel={grabberLabel}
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

      {turn.guide.status === 'running' || (turn.guide.guide && !guideViewOpen) ? (
        <div className="fixed bottom-[calc(var(--space-float-inset)+env(safe-area-inset-bottom)+64px)] left-1/2 z-notice w-[min(20rem,90vw)] -translate-x-1/2">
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

      {mockFlow ? (
        <div
          className="pointer-events-none fixed bottom-2 left-2 z-notice rounded-chip border px-2 py-1 text-caption2"
          style={{ borderColor: 'var(--color-separator)', backgroundColor: 'var(--color-background-tertiary)', color: 'var(--color-label-secondary)' }}
        >
          🧪 가짜 흐름 재생 중: {mockFlow} (×{getMockSpeedFromUrl()})
        </div>
      ) : null}
    </div>
  )
}
