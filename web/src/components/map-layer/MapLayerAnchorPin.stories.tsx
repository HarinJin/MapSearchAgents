import type { Meta, StoryObj } from '@storybook/react-vite'

import kidsFixture from '@fixtures/search-response.kids.json'

import { MapLayerAnchorPin } from './MapLayerAnchorPin'
import { MapStage } from './MapStage'

const location = kidsFixture.response.searchParams.location

const meta: Meta<typeof MapLayerAnchorPin> = {
  title: 'map-layer/MapLayerAnchorPin',
  component: MapLayerAnchorPin,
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

type Story = StoryObj<typeof MapLayerAnchorPin>

export const WithName: Story = {
  name: '이름 있음 (광교)',
  args: { lat: location.lat, lng: location.lng, label: location.name },
}

export const NoName: Story = {
  name: '이름 없음(좌표만)',
  args: { lat: location.lat, lng: location.lng, label: null },
}
