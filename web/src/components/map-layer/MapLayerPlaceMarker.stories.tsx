// 상태 5가지(기본·맨 위 카드·넘김·찜·결정) — 와이어프레임 3절 "카드 ↔ 지도 짝".
import type { Meta, StoryObj } from '@storybook/react-vite'

import kidsFixture from '@fixtures/search-response.kids.json'

import { MapLayerPlaceMarker } from './MapLayerPlaceMarker'
import { MapStage } from './MapStage'

const place = kidsFixture.response.places[0] as { id: string; lat: number; lng: number; categoryCode: string; displayName: string }

const meta: Meta<typeof MapLayerPlaceMarker> = {
  title: 'map-layer/MapLayerPlaceMarker',
  component: MapLayerPlaceMarker,
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <div style={{ position: 'relative', width: '100%', height: '100vh' }}>
        <MapStage focus={{ lat: place.lat, lng: place.lng, zoom: 16 }}>
          <Story />
        </MapStage>
      </div>
    ),
  ],
}
export default meta

type Story = StoryObj<typeof MapLayerPlaceMarker>

export const Default: Story = { args: { place, lat: place.lat, lng: place.lng, number: 3, state: 'default' } }
export const Top: Story = { name: '맨 위 카드(강조)', args: { place, lat: place.lat, lng: place.lng, number: 1, state: 'top' } }
export const Passed: Story = { name: '넘김(흐리게)', args: { place, lat: place.lat, lng: place.lng, number: 2, state: 'passed' } }
export const Liked: Story = { name: '찜(♥)', args: { place, lat: place.lat, lng: place.lng, number: 4, state: 'liked' } }
export const Chosen: Story = { name: '결정(가장 크게)', args: { place, lat: place.lat, lng: place.lng, number: 5, state: 'chosen' } }
