// route.decodedPoints를 그대로 그리는지 보는 스토리(발주서 8절 5번 — 직선 잇기 금지).
import type { Meta, StoryObj } from '@storybook/react-vite'

import routeFixture from '@fixtures/search-response.route.json'

import { MapLayerRouteLine } from './MapLayerRouteLine'
import { MapStage } from './MapStage'

const route = routeFixture.response.route

const meta: Meta<typeof MapLayerRouteLine> = {
  title: 'map-layer/MapLayerRouteLine',
  component: MapLayerRouteLine,
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <div style={{ position: 'relative', width: '100%', height: '100vh' }}>
        <MapStage fitPoints={route.decodedPoints} padding={{ top: 40, right: 40, bottom: 40, left: 40 }}>
          <Story />
        </MapStage>
      </div>
    ),
  ],
}
export default meta

type Story = StoryObj<typeof MapLayerRouteLine>

export const RouteDecodedPoints: Story = {
  name: '강남→판교 (190점)',
  args: { points: route.decodedPoints },
}

export const NoPoints: Story = {
  name: '점 1개 이하(안 그림)',
  args: { points: [route.decodedPoints[0]] },
}
