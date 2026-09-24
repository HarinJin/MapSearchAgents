import type { Meta, StoryObj } from '@storybook/react-vite'

import routeFixture from '@fixtures/search-response.route.json'
import { nearestPointOnPolyline } from '@/lib/geo'

import { RouteSummary } from './RouteSummary'

const route = routeFixture.response.route
const chosenPlace = routeFixture.response.places.find((p) => p.lat != null && p.lng != null) as {
  displayName: string
  lat: number
  lng: number
}
const nearest = nearestPointOnPolyline({ lat: chosenPlace.lat, lng: chosenPlace.lng }, route.decodedPoints)!

const meta: Meta<typeof RouteSummary> = {
  title: 'route/RouteSummary',
  component: RouteSummary,
  parameters: { layout: 'padded' },
}
export default meta

type Story = StoryObj<typeof RouteSummary>

export const NoDecision: Story = {
  name: '결정 전(이탈 거리 없음)',
  args: { route },
}

export const WithDecision: Story = {
  name: '장소 결정 후(이탈 거리 있음)',
  args: {
    route,
    deviation: { placeName: chosenPlace.displayName, distanceMeters: nearest.distanceMeters },
  },
}
