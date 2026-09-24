// MapStage 스토리. fixtures 실제 데이터(search-response.kids.json = 반경 검색,
// search-response.route.json = 경로 검색 15곳·190점 폴리라인)로 지도 타일이 실제로 뜨는지,
// 애플 지도 색 덮어쓰기·라벨(name:ko)·경로선·반경 원·마커가 함께 동작하는지 본다.
import { useEffect } from 'react'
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

// MapStage는 html 루트(document.documentElement)의 data-theme/class를 지켜본다(검수 지시
// 3번) — 그래서 다크/라이트를 실제로 시험하려면 로컬 div가 아니라 html 루트에 넣어야 한다.
// useEffect로 넣으면 자식(MapStage)의 마운트 이펙트(스타일 fetch)가 먼저 돌아 버려서
// 첫 렌더 시점의 테마를 놓친다 — 렌더링 중에 바로 반영해 MapStage가 뜨기 전에 확정한다.
function ForceHtmlTheme({ theme, children }: { theme: 'light' | 'dark'; children: React.ReactNode }) {
  if (typeof document !== 'undefined') document.documentElement.dataset.theme = theme
  useEffect(() => {
    return () => {
      delete document.documentElement.dataset.theme
    }
  }, [])
  return <>{children}</>
}

export const Dark_Zoom12: Story = {
  name: '다크 모드 · 서울 줌 12',
  render: () => (
    <ForceHtmlTheme theme="dark">
      <div style={stageBox}>
        <MapStage focus={{ lat: 37.5665, lng: 126.978, zoom: 12 }} />
      </div>
    </ForceHtmlTheme>
  ),
}

export const Dark_Zoom15: Story = {
  name: '다크 모드 · 서울 줌 15(건물·도로 이름 확인)',
  render: () => (
    <ForceHtmlTheme theme="dark">
      <div style={stageBox}>
        <MapStage focus={{ lat: 37.5665, lng: 126.978, zoom: 15 }} />
      </div>
    </ForceHtmlTheme>
  ),
}

export const Light_Zoom12: Story = {
  name: '라이트 모드 · 서울 줌 12',
  render: () => (
    <ForceHtmlTheme theme="light">
      <div style={stageBox}>
        <MapStage focus={{ lat: 37.5665, lng: 126.978, zoom: 12 }} />
      </div>
    </ForceHtmlTheme>
  ),
}

export const Light_Zoom15: Story = {
  name: '라이트 모드 · 서울 줌 15(건물·도로 이름 확인)',
  render: () => (
    <ForceHtmlTheme theme="light">
      <div style={stageBox}>
        <MapStage focus={{ lat: 37.5665, lng: 126.978, zoom: 15 }} />
      </div>
    </ForceHtmlTheme>
  ),
}
