import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ResultsListPanel, type ResultsListPanelRow } from './ResultsListPanel'
import { ResultsStaleVeil } from './ResultsStaleVeil'
import { useResultsStore, sortPlaceIds } from '@/lib/store/resultsStore'
import { formatDistance, formatRelativeTime } from '@/lib/format'
import routeData from '@fixtures/search-response.route.json'

const places = routeData.response.places

function rowsFromStore(store: ReturnType<typeof useResultsStore>): ResultsListPanelRow[] {
  const byId = new Map(places.map((p) => [p.id, p]))
  return store.order.map((id, i) => {
    const place = byId.get(id)!
    const status = store.chosen === id ? 'chosen' : store.liked.includes(id) ? 'liked' : store.passed.includes(id) ? 'passed' : null
    return {
      id,
      index: i + 1,
      displayName: place.displayName,
      categoryName: place.categoryName,
      distanceText: formatDistance(place.distanceFromStart ?? place.distance),
      status,
      isTop: store.queue[0] === id,
    }
  })
}

function PanelWithStore({
  collapsedInitially = false,
  liked = [],
  showStaleVeil = false,
  width = 'var(--size-list-w)',
}: {
  collapsedInitially?: boolean
  liked?: string[]
  showStaleVeil?: boolean
  width?: string
}) {
  const store = useResultsStore()
  const [collapsed, setCollapsed] = React.useState(collapsedInitially)
  React.useEffect(() => {
    store.setPlaces(
      places.map((p) => ({ id: p.id, distance: p.distance, distanceFromStart: p.distanceFromStart, rating: p.rating })),
      'route',
    )
    liked.forEach((id) => store.like(id))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div style={{ width, height: '520px' }}>
      <ResultsListPanel
        totalCount={places.length}
        sort={store.sort}
        onSortChange={(sort) => {
          store.setSort(sort)
          sortPlaceIds(places, sort, 'route')
        }}
        showRatingSort={false}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((v) => !v)}
        rows={rowsFromStore(store)}
        onSelectRow={store.selectRow}
        likedPlaces={store.liked.map((id) => ({ id, displayName: places.find((p) => p.id === id)!.displayName }))}
        onChooseLiked={store.choose}
        staleVeil={showStaleVeil ? <ResultsStaleVeil relativeTime={formatRelativeTime(Date.now() - 3 * 60 * 60 * 1000)} onResend={() => {}} /> : undefined}
      />
    </div>
  )
}

const meta: Meta<typeof ResultsListPanel> = {
  title: '결과/ResultsListPanel',
  parameters: { layout: 'centered' },
}
export default meta
type Story = StoryObj<typeof ResultsListPanel>

export const 기본: Story = { render: () => <PanelWithStore /> }
export const 찜여러곳: Story = { render: () => <PanelWithStore liked={[places[0].id, places[1].id, places[3].id]} /> }
export const 접힘: Story = { render: () => <PanelWithStore collapsedInitially /> }
export const 기록에서펼침_흐린안내: Story = { render: () => <PanelWithStore liked={[places[0].id]} showStaleVeil /> }
export const 좁은화면폭: Story = { render: () => <PanelWithStore width="var(--size-list-w-md)" /> }
