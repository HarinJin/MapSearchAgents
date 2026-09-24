import type { Meta, StoryObj } from '@storybook/react-vite'

import kidsFixture from '@fixtures/search-response.kids.json'

import { MapLayerRadiusRing } from './MapLayerRadiusRing'
import { MapStage } from './MapStage'

const { location, radius } = kidsFixture.response.searchParams

const meta: Meta<typeof MapLayerRadiusRing> = {
  title: 'map-layer/MapLayerRadiusRing',
  component: MapLayerRadiusRing,
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <div style={{ position: 'relative', width: '100%', height: '100vh' }}>
        <MapStage focus={{ lat: location.lat, lng: location.lng, zoom: 13 }}>
          <Story />
        </MapStage>
      </div>
    ),
  ],
}
export default meta

type Story = StoryObj<typeof MapLayerRadiusRing>

export const Radius2km: Story = {
  name: '반경 2km (광교, kids 픽스처)',
  args: { center: location, radiusMeters: radius },
}

export const Radius500m: Story = {
  name: '반경 500m',
  args: { center: location, radiusMeters: 500 },
}
