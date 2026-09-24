import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'

import { MapInstanceContext } from '@/components/map-layer/MapContext'
import { MapStage } from '@/components/map-layer/MapStage'

import { MapControlMyLocation } from './MapControlMyLocation'

import type { Map as MaplibreMap } from 'maplibre-gl'

// ControlSlot에서 MapStage의 형제로 놓이므로, 지도 인스턴스를 끌어올려 Provider로 같이 감싼다.
function MapWithControlDecorator({ children }: { children: React.ReactNode }) {
  const [map, setMap] = useState<MaplibreMap | null>(null)
  return (
    <div style={{ position: 'relative', width: '100%', height: '100vh' }}>
      <MapInstanceContext.Provider value={map}>
        <MapStage focus={{ lat: 37.5665, lng: 126.978, zoom: 12 }} onMapReady={setMap} />
        <div style={{ position: 'absolute', top: 16, right: 16 }}>{children}</div>
      </MapInstanceContext.Provider>
    </div>
  )
}

const meta: Meta<typeof MapControlMyLocation> = {
  title: 'map-control/MapControlMyLocation',
  component: MapControlMyLocation,
  parameters: { layout: 'fullscreen' },
  decorators: [(Story) => <MapWithControlDecorator><Story /></MapWithControlDecorator>],
}
export default meta

type Story = StoryObj<typeof MapControlMyLocation>

export const Default: Story = {
  args: {
    onLocate: (loc) => console.log('[MapControlMyLocation] onLocate', loc),
    onError: (msg) => console.log('[MapControlMyLocation] onError', msg),
  },
}
