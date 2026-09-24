import type { Meta, StoryObj } from '@storybook/react-vite'

import routeFixture from '@fixtures/search-response.route.json'

import { MapLayerDestinationPin } from './MapLayerDestinationPin'
import { MapStage } from './MapStage'

const destination = routeFixture.response.route.destination

const meta: Meta<typeof MapLayerDestinationPin> = {
  title: 'map-layer/MapLayerDestinationPin',
  component: MapLayerDestinationPin,
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <div style={{ position: 'relative', width: '100%', height: '100vh' }}>
        <MapStage focus={{ lat: destination.lat, lng: destination.lng, zoom: 14 }}>
          <Story />
        </MapStage>
      </div>
    ),
  ],
}
export default meta

type Story = StoryObj<typeof MapLayerDestinationPin>

export const WithName: Story = {
  name: '이름 있음 (판교)',
  args: { lat: destination.lat, lng: destination.lng, label: destination.name },
}

export const NoName: Story = {
  name: '이름 없음(좌표만)',
  args: { lat: destination.lat, lng: destination.lng, label: null },
}
