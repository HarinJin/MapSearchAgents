import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ResultsSwipeDeck } from './ResultsSwipeDeck'
import { useResultsStore } from '@/lib/store/resultsStore'
import { computeDistributionContext } from '@/lib/format'
import routeData from '@fixtures/search-response.route.json'
import guideData from '@fixtures/guide-data.shibuya-ramen.json'
import type { PlaceSwipeCardEvidenceEntry } from '@/components/place/PlaceSwipeCard'
import type { Place } from '@/lib/api/types'

// fixtures JSON은 provider·status·source 같은 필드를 string으로만 추론한다(리터럴 유니언 아님) —
// 실제 값은 항상 정해진 문자열이므로 화면이 쓰는 타입으로 다시 좁힌다.
const routePlaces = routeData.response.places as unknown as Place[]
const guidePlaces = guideData.places as unknown as Place[]
const conditions = routeData.meta.answer.conditions
const notesByPlaceId = Object.fromEntries(routeData.meta.answer.placeNotes.map((n) => [n.placeId, n.note]))
const evidenceByPlaceId = Object.fromEntries(
  routeData.meta.answer.placeEvidence.map((e) => [
    e.placeId,
    e.items.map((item) => ({ ...item, label: conditions.find((c) => c.id === item.conditionId)?.label })),
  ]),
) as unknown as Record<string, PlaceSwipeCardEvidenceEntry[]>

// 실제 zustand 카드 뭉치 가게(lib/store/resultsStore)를 그대로 물려 실제 화면과 같은 동작(끌기 → 찜/넘김 →
// 목록·마커 상태)을 스토리북에서도 그대로 시험할 수 있게 한다.
function DeckWithStore({ fan, size, liked = [] }: { fan?: boolean; size?: 'md' | 'sm'; liked?: string[] }) {
  const store = useResultsStore()
  React.useEffect(() => {
    store.setPlaces(routePlaces, 'route')
    liked.forEach((id) => store.like(id))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const likeZoneRef = React.useRef<HTMLDivElement>(null)

  return (
    <div className="flex flex-col items-center gap-4">
      <div ref={likeZoneRef} className="flex h-12 w-32 items-center justify-center rounded-lg border text-xs" style={{ borderColor: 'var(--color-separator)' }}>
        찜 칸 {store.liked.length}
      </div>
      <ResultsSwipeDeck
        places={routePlaces}
        queue={store.cluster ? store.queue : store.queue}
        fan={fan}
        onLike={store.like}
        onPass={store.pass}
        onCloseFan={store.closeCluster}
        getLikeTargetRect={() => likeZoneRef.current?.getBoundingClientRect() ?? null}
        notesByPlaceId={notesByPlaceId}
        evidenceByPlaceId={evidenceByPlaceId}
        size={size}
      />
      <p className="text-xs" style={{ color: 'var(--color-label-tertiary)' }}>
        남은 {store.queue.length} · 찜 {store.liked.length} · 넘김 {store.passed.length}
      </p>
    </div>
  )
}

const meta: Meta<typeof ResultsSwipeDeck> = {
  title: '결과/ResultsSwipeDeck',
  parameters: { layout: 'centered' },
}
export default meta
type Story = StoryObj<typeof ResultsSwipeDeck>

export const 기본_경로검색_10곳: Story = { render: () => <DeckWithStore /> }
export const 이미찜한카드있음: Story = { render: () => <DeckWithStore liked={[routePlaces[0].id, routePlaces[1].id]} /> }
export const 좁은화면_sm: Story = { render: () => <DeckWithStore size="sm" /> }

function ClusterFanStory() {
  const store = useResultsStore()
  const clusterPlaces = guidePlaces.slice(0, 3)
  const distributionCtx = computeDistributionContext(clusterPlaces)
  React.useEffect(() => {
    store.setPlaces(guidePlaces, 'radius')
    store.openCluster(
      'cluster-1',
      clusterPlaces.map((p) => p.id),
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <ResultsSwipeDeck
      places={guidePlaces}
      queue={store.queue}
      fan
      clusterCount={clusterPlaces.length}
      onLike={store.like}
      onPass={store.pass}
      onCloseFan={store.closeCluster}
      distributionCtx={distributionCtx}
    />
  )
}

export const 묶음마커_포커패부채꼴: Story = { render: () => <ClusterFanStory /> }

export const 카드다넘기면빈덱은아무것도안그림: Story = {
  render: () => <ResultsSwipeDeck places={routePlaces} queue={[]} onLike={() => {}} onPass={() => {}} />,
}
