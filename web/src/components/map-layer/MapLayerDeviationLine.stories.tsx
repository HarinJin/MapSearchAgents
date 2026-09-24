// 경로 이탈선. 가장 가까운 점은 web/src/lib/geo/route.ts(nearestPointOnPolyline)로 실제 계산해서
// 쓴다 — 스토리에서도 좌표를 지어내지 않는다(발주서 8절 5번).
import type { Meta, StoryObj } from '@storybook/react-vite'

import routeFixture from '@fixtures/search-response.route.json'
import { nearestPointOnPolyline } from '@/lib/geo'

import { MapLayerDeviationLine } from './MapLayerDeviationLine'
import { MapStage } from './MapStage'

const route = routeFixture.response.route
const chosenPlace = routeFixture.response.places.find((p) => p.lat != null && p.lng != null) as { lat: number; lng: number }
const nearest = nearestPointOnPolyline({ lat: chosenPlace.lat, lng: chosenPlace.lng }, route.decodedPoints)!

const meta: Meta<typeof MapLayerDeviationLine> = {
  title: 'map-layer/MapLayerDeviationLine',
  component: MapLayerDeviationLine,
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <div style={{ position: 'relative', width: '100%', height: '100vh' }}>
        <MapStage focus={{ lat: chosenPlace.lat, lng: chosenPlace.lng, zoom: 15 }}>
          <Story />
        </MapStage>
      </div>
    ),
  ],
}
export default meta

type Story = StoryObj<typeof MapLayerDeviationLine>

export const WithDistance: Story = {
  name: '이탈 거리 있음',
  args: { from: chosenPlace, to: { lat: nearest.lat, lng: nearest.lng }, distanceMeters: nearest.distanceMeters },
}
