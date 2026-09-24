import type { Meta, StoryObj } from '@storybook/react-vite'

import kidsFixture from '@fixtures/search-response.kids.json'

import { MapLayerClusterMarker } from './MapLayerClusterMarker'
import { MapStage } from './MapStage'

const location = kidsFixture.response.searchParams.location

const meta: Meta<typeof MapLayerClusterMarker> = {
  title: 'map-layer/MapLayerClusterMarker',
  component: MapLayerClusterMarker,
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <div style={{ position: 'relative', width: '100%', height: '100vh' }}>
        <MapStage focus={{ lat: location.lat, lng: location.lng, zoom: 15 }}>
          <Story />
        </MapStage>
      </div>
    ),
  ],
}
export default meta

type Story = StoryObj<typeof MapLayerClusterMarker>

export const TwoPlaces: Story = { name: '2곳 묶임', args: { lat: location.lat, lng: location.lng, count: 2 } }
export const FivePlaces: Story = { name: '5곳 묶임', args: { lat: location.lat, lng: location.lng, count: 5 } }
