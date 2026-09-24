import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'

import kidsFixture from '@fixtures/search-response.kids.json'
import { MapInstanceContext } from '@/components/map-layer/MapContext'
import { MapStage } from '@/components/map-layer/MapStage'

import { MapControlFitResults } from './MapControlFitResults'

import type { Map as MaplibreMap } from 'maplibre-gl'

const places = kidsFixture.response.places.filter((p) => p.lat != null && p.lng != null) as Array<{ lat: number; lng: number }>

// ControlSlot에서 MapStage의 형제로 놓이므로, 지도 인스턴스를 끌어올려 Provider로 같이 감싼다
// (실제 화면 조립과 같은 모양 — MapStage.tsx의 onMapReady 참조).
function MapWithControlDecorator({ children }: { children: React.ReactNode }) {
  const [map, setMap] = useState<MaplibreMap | null>(null)
  return (
    <div style={{ position: 'relative', width: '100%', height: '100vh' }}>
      <MapInstanceContext.Provider value={map}>
        <MapStage focus={{ lat: places[0].lat, lng: places[0].lng, zoom: 17 }} onMapReady={setMap} />
        <div style={{ position: 'absolute', top: 16, right: 16 }}>{children}</div>
      </MapInstanceContext.Provider>
    </div>
  )
}

const meta: Meta<typeof MapControlFitResults> = {
  title: 'map-control/MapControlFitResults',
  component: MapControlFitResults,
  parameters: { layout: 'fullscreen' },
  decorators: [(Story) => <MapWithControlDecorator><Story /></MapWithControlDecorator>],
}
export default meta

type Story = StoryObj<typeof MapControlFitResults>

export const WithPoints: Story = { name: '결과 15곳 있음', args: { points: places } }
export const NoPoints: Story = { name: '결과 없음(비활성)', args: { points: [] } }
