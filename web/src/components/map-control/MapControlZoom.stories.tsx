import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'

import { MapInstanceContext } from '@/components/map-layer/MapContext'
import { MapStage } from '@/components/map-layer/MapStage'

import { MapControlZoom } from './MapControlZoom'

import type { Map as MaplibreMap } from 'maplibre-gl'

// map-control 부품은 실제 화면(ControlSlot)에서 MapStage의 형제로 놓인다 — React context는
// 형제로 못 흐르니, 여기서도 실제 화면 조립과 같은 모양으로 지도 인스턴스를 끌어올려
// <MapInstanceContext.Provider>로 MapStage와 버튼을 같이 감싼다(MapStage.tsx의 onMapReady 참조).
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

const meta: Meta<typeof MapControlZoom> = {
  title: 'map-control/MapControlZoom',
  component: MapControlZoom,
  parameters: { layout: 'fullscreen' },
  decorators: [(Story) => <MapWithControlDecorator><Story /></MapWithControlDecorator>],
}
export default meta

type Story = StoryObj<typeof MapControlZoom>

export const Default: Story = { args: {} }
export const HiddenOnNarrow: Story = { name: '좁은 화면 숨김', args: { hidden: true } }
