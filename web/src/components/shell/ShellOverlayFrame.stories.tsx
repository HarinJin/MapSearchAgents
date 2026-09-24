import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'

import recorded from '@fixtures/turn-events.recorded.json'
import type { EchoData, TurnEvent, UnderstoodData } from '@/lib/api/types'
import { Badge } from '@/components/foundation/badge'
import { Button } from '@/components/foundation/button'

import { ShellBudgetBadge } from './ShellBudgetBadge'
import { ShellGlassPanel } from './ShellGlassPanel'
import { ShellOverlayFrame } from './ShellOverlayFrame'

const meta = {
  title: 'shell/ShellOverlayFrame',
  component: ShellOverlayFrame,
  parameters: { layout: 'fullscreen' },
  args: {
    understood: null,
    controls: null,
    list: null,
    deck: null,
    dock: null,
    listCollapsed: false,
    sheetOpen: false,
    onSheetOpenChange: () => {},
    grabberLabel: '결과 없음',
  },
} satisfies Meta<typeof ShellOverlayFrame>

export default meta
type Story = StoryObj<typeof meta>

// 실제 녹화 이벤트(fixtures/turn-events.recorded.json 시나리오 1: 강남→판교 경로 검색)에서
// echo/understood를 그대로 가져와 슬롯 안 스텁을 채운다 — 지어낸 문구를 쓰지 않는다.
const routeTurn = (recorded as { scenarios: { turns: { events: TurnEvent[] }[] }[] }).scenarios[1].turns[0]
const echo = routeTurn.events.find((e) => e.type === 'echo')!.data as EchoData
const understood = routeTurn.events.find((e) => e.type === 'understood')!.data as UnderstoodData
const conditionsText =
  understood.action === 'search' ? understood.conditions.map((c) => c.label).join(' · ') : ''

function MapBackdrop() {
  return (
    <div
      className="fixed inset-0"
      style={{
        background:
          'linear-gradient(0deg, var(--color-map-style-land) 0%, var(--color-map-style-water) 100%)',
      }}
      aria-hidden
    />
  )
}

function UnderstoodStub() {
  return (
    <ShellGlassPanel radiusClassName="rounded-chip" className="flex max-w-full items-center gap-s px-m py-s text-sm">
      <span className="shrink-0 text-caption1 font-bold text-label-secondary">이렇게 이해했어요</span>
      <span className="truncate">{conditionsText}</span>
    </ShellGlassPanel>
  )
}

function ControlsStub() {
  return (
    <div className="flex flex-col items-end gap-float-gap">
      <ShellGlassPanel radiusClassName="rounded-panel" className="flex flex-col gap-xs p-xs">
        <Button variant="glass" size="icon" aria-label="확대">＋</Button>
        <Button variant="glass" size="icon" aria-label="축소">−</Button>
        <Button variant="glass" size="icon" aria-label="결과 전체 보기">⤢</Button>
        <Button variant="glass" size="icon" aria-label="내 위치">◎</Button>
      </ShellGlassPanel>
      <ShellBudgetBadge budget={{ date: '2026-09-24', textSearchCalls: 3, textSearchCap: 30, detailsCalls: 0, detailsCap: 60 }} />
    </div>
  )
}

function DeckStub() {
  return (
    <ShellGlassPanel className="flex w-[var(--size-card-w-sm)] flex-col gap-s p-m md:w-[var(--size-card-w)]">
      <div className="flex h-32 items-center justify-center rounded-photo bg-background-secondary text-caption1">
        사진 자리
      </div>
      <div className="text-title3">1. 장소 이름 1</div>
      <div className="text-footnote text-label-secondary">경로에서 80m · 영업 확인 필요</div>
      <div className="flex gap-xs">
        <Badge variant="glass">경로 위 ✓</Badge>
        <Badge variant="condition-unknown">점심 영업 ?</Badge>
      </div>
    </ShellGlassPanel>
  )
}

function DockStub() {
  return (
    <ShellGlassPanel className="flex flex-col gap-s p-s">
      <div className="flex gap-xs overflow-x-auto pl-[var(--size-char-sm)]">
        {echo.chips.map((c, i) => (
          <Badge key={i} variant="glass" className="shrink-0">
            {c.text}
          </Badge>
        ))}
      </div>
      <div className="flex items-center gap-s">
        <Button variant="glass" size="icon" aria-label="지난 질문">🕘</Button>
        <div className="h-11 flex-1 rounded-field bg-background-secondary px-m text-body leading-11">
          강남에서 판교 가는 길에 점심 먹을 곳
        </div>
        <Button size="icon" aria-label="보내기">↑</Button>
      </div>
    </ShellGlassPanel>
  )
}

function ListStub() {
  return (
    <ShellGlassPanel className="flex h-full flex-col gap-s p-m">
      <div className="flex items-center gap-s text-headline">
        <span>결과 15곳</span>
        <Badge variant="glass" className="ml-auto">경로순</Badge>
      </div>
      <div className="rounded-sm border border-dashed border-separator p-s text-caption1 text-label-secondary">
        ♥ 찜 0 — 오른쪽으로 넘긴 카드가 여기 쌓여요
      </div>
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="flex items-center gap-s rounded-sm px-s py-xs text-sm">
          <span className="flex size-6 items-center justify-center rounded-full border border-foreground text-caption2">
            {i + 1}
          </span>
          <span className="min-w-0 flex-1 truncate">장소 이름 {i + 1}</span>
        </div>
      ))}
    </ShellGlassPanel>
  )
}

function Frame(props: Partial<React.ComponentProps<typeof ShellOverlayFrame>>) {
  const [listCollapsed, setListCollapsed] = React.useState(props.listCollapsed ?? false)
  const [sheetOpen, setSheetOpen] = React.useState(props.sheetOpen ?? false)
  return (
    <div className="relative h-[900px] w-full overflow-hidden">
      <MapBackdrop />
      <ShellOverlayFrame
        understood={<UnderstoodStub />}
        controls={<ControlsStub />}
        deck={<DeckStub />}
        dock={<DockStub />}
        list={<ListStub />}
        listCollapsed={listCollapsed}
        onSheetOpenChange={setSheetOpen}
        sheetOpen={sheetOpen}
        grabberLabel="결과 15 · 찜 0"
        {...props}
      />
      <button
        type="button"
        className="pointer-events-auto fixed bottom-2 left-1/2 z-notice -translate-x-1/2 rounded-full bg-foreground px-m py-xs text-xs text-background"
        onClick={() => setListCollapsed((v) => !v)}
      >
        목록 접기 토글({listCollapsed ? '접힘' : '펼침'})
      </button>
    </div>
  )
}

/** 넓은 화면(1024+) — 목록창 왼쪽 전체 높이, 가운데 줄, 오른쪽 조작. */
export const Wide: Story = {
  render: () => (
    <div className="mx-auto w-[1440px]">
      <Frame />
    </div>
  ),
}

/** 넓은 화면, 목록 접힘 — 머리줄만 남고 목록 칸이 좁아진다. */
export const WideListCollapsed: Story = {
  render: () => (
    <div className="mx-auto w-[1440px]">
      <Frame listCollapsed />
    </div>
  ),
}

/** 좁은 화면(390) — 한 열, 명령창+목록이 ShellSheet로 묶여 아래에 온다(시트 닫힘). */
export const Narrow: Story = {
  render: () => (
    <div className="mx-auto w-[390px]">
      <Frame />
    </div>
  ),
}

/** 좁은 화면, 시트 열림 — 손잡이를 눌러 명령창 아래로 목록이 펼쳐진 상태. */
export const NarrowSheetOpen: Story = {
  render: () => (
    <div className="mx-auto w-[390px]">
      <Frame sheetOpen />
    </div>
  ),
}
