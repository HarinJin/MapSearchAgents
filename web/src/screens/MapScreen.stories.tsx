// MapScreen 자체 스토리 — 목(mock) 흐름 재생. lib/api/client.ts가 ?mock=<흐름>&speed=<n>을
// 읽어 mockClient로 갈아탄다(발주서 6절 5번 "목 모드"). 스토리 프리뷰 iframe의 주소를
// history.replaceState로 미리 바꿔 두면 MapScreen이 켜질 때 그 흐름을 그대로 재생한다.
import { useEffect, useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'

import { resetClientCache } from '@/lib/api/client'
import { useResultsStore } from '@/lib/store/resultsStore'
import { useTurnStore } from '@/lib/store/turnStore'

import { MapScreen } from './MapScreen'

function MockFlowStory({ flowKey, speed = 4 }: { flowKey: string; speed?: number }) {
  const [ready, setReady] = useState(false)

  useEffect(() => {
    // 이전 스토리에서 남은 turnStore/resultsStore 상태를 지우고, 주소를 이번 흐름으로 바꾼다.
    useTurnStore.getState().reset()
    useResultsStore.getState().reset()
    const params = new URLSearchParams(window.location.search)
    params.set('mock', flowKey)
    params.set('speed', String(speed))
    window.history.replaceState(null, '', `${window.location.pathname}?${params.toString()}`)
    resetClientCache()
    setReady(true)
  }, [flowKey, speed])

  if (!ready) return null
  return <MapScreen />
}

const meta: Meta<typeof MapScreen> = {
  title: '조립도/MapScreen',
  parameters: { layout: 'fullscreen' },
}
export default meta
type Story = StoryObj<typeof MapScreen>

/** 경로 검색(강남→판교) — 먼저 온 것부터 채워지는지, 경로선·마커·카드 뭉치까지 8배속 재생. */
export const 경로검색_재생: Story = {
  name: '경로 검색 재생 (recorded/route-search)',
  render: () => <MockFlowStory flowKey="recorded/route-search" speed={4} />,
}

/** 위치를 몰라 되묻는 흐름 → 답 → 다음 턴(광교로 입력). */
export const 되묻기_재생: Story = {
  name: '되묻기 → 답 재생 (recorded/clarify-then-reply)',
  render: () => <MockFlowStory flowKey="recorded/clarify-then-reply" speed={4} />,
}

/** 반경 검색 뒤 좁히기("그중에 가까운 데만 보여줘") — route·search 단계가 skipped로 온다. */
export const 좁히기_재생: Story = {
  name: '검색 → 좁히기 재생 (recorded/search-then-refine)',
  render: () => <MockFlowStory flowKey="recorded/search-then-refine" speed={4} />,
}

/** 첫 질문 도중 새 질문을 보내 이전 턴이 취소되는 흐름(turn.done.cancelled). */
export const 새질문이이전턴취소: Story = {
  name: '새 질문이 이전 턴을 취소 (recorded/superseded)',
  render: () => <MockFlowStory flowKey="recorded/superseded" speed={4} />,
}
