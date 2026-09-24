// MapStage 스토리. fixtures 실제 데이터(search-response.kids.json = 반경 검색,
// search-response.route.json = 경로 검색 15곳·190점 폴리라인)로 지도 타일이 실제로 뜨는지,
// 애플 지도 색 덮어쓰기·라벨(name:ko)·경로선·반경 원·마커가 함께 동작하는지 본다.
import type { Meta, StoryObj } from '@storybook/react-vite'

import kidsFixture from '@fixtures/search-response.kids.json'
import routeFixture from '@fixtures/search-response.route.json'

import { MapLayerAnchorPin } from './MapLayerAnchorPin'
import { MapLayerDestinationPin } from './MapLayerDestinationPin'
import { MapLayerPlaceMarker } from './MapLayerPlaceMarker'
import { MapLayerRadiusRing } from './MapLayerRadiusRing'
import { MapLayerRouteLine } from './MapLayerRouteLine'
import { MapStage } from './MapStage'

const meta: Meta<typeof MapStage> = {
  title: 'map-layer/MapStage',
  component: MapStage,
  parameters: { layout: 'fullscreen' },
}
export default meta

type Story = StoryObj<typeof MapStage>

const stageBox = { position: 'relative' as const, width: '100%', height: '100vh' }

export const Empty: Story = {
  render: () => (
    <div style={stageBox}>
      <MapStage />
    </div>
  ),
}

export const RadiusSearch_Kids: Story = {
  name: '반경 검색 (kids 픽스처)',
  render: () => {
    const response = kidsFixture.response as {
      searchParams: { location: { lat: number; lng: number; name: string | null }; radius: number }
      places: Array<{ id: string; lat: number | null; lng: number | null; categoryCode: string; displayName: string }>
    }
    const { location, radius } = response.searchParams
    const places = response.places.filter((p): p is typeof p & { lat: number; lng: number } => p.lat != null && p.lng != null)
    return (
      <div style={stageBox}>
        <MapStage focus={{ lat: location.lat, lng: location.lng, zoom: 14 }}>
          <MapLayerRadiusRing center={location} radiusMeters={radius} />
          <MapLayerAnchorPin lat={location.lat} lng={location.lng} label={location.name} />
          {places.map((p, i) => (
            <MapLayerPlaceMarker key={p.id} place={p} lat={p.lat} lng={p.lng} number={i + 1} state={i === 0 ? 'top' : 'default'} />
          ))}
        </MapStage>
      </div>
    )
  },
}

export const RouteSearch: Story = {
  name: '경로 검색 (route 픽스처, 190점 폴리라인·15곳)',
  render: () => {
    const response = routeFixture.response as {
      places: Array<{ id: string; lat: number | null; lng: number | null; categoryCode: string; displayName: string }>
    }
    const route = routeFixture.response.route as {
      origin: { lat: number; lng: number; name: string | null }
      destination: { lat: number; lng: number; name: string | null }
      decodedPoints: Array<{ lat: number; lng: number }>
    }
    const places = response.places.filter((p): p is typeof p & { lat: number; lng: number } => p.lat != null && p.lng != null)
    return (
      <div style={stageBox}>
        <MapStage fitPoints={route.decodedPoints} padding={{ top: 40, right: 40, bottom: 40, left: 40 }}>
          <MapLayerRouteLine points={route.decodedPoints} />
          <MapLayerAnchorPin lat={route.origin.lat} lng={route.origin.lng} label={route.origin.name} />
          <MapLayerDestinationPin lat={route.destination.lat} lng={route.destination.lng} label={route.destination.name} />
          {places.map((p, i) => (
            <MapLayerPlaceMarker key={p.id} place={p} lat={p.lat} lng={p.lng} number={i + 1} state="default" />
          ))}
        </MapStage>
      </div>
    )
  },
}

export const Dark: Story = {
  name: '다크 모드',
  render: () => (
    <div style={stageBox} data-theme="dark">
      <MapStage dark focus={{ lat: 37.5665, lng: 126.978, zoom: 12 }} />
    </div>
  ),
}
