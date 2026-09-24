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
    hasResults: true,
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
      <span className="shrink-0 text-caption1 font-bold text-text-secondary">이렇게 이해했어요</span>
      <span className="truncate">{conditionsText}</span>
    </ShellGlassPanel>
  )
}

/** 검수 지적(2026-09-25) 3번 — 오른쪽 위 항상 같은 자리(절대 배치)에 얹히는 조작 묶음.
 * 예산 배지가 있어도/없어도 가운데 줄 폭에 전혀 영향을 주지 않는다. */
function ControlsStub({ withBudget }: { withBudget: boolean }) {
  return (
    <div className="flex flex-col items-end gap-float-gap">
      <ShellGlassPanel radiusClassName="rounded-panel" className="flex flex-col gap-xs p-xs">
        <Button variant="glass" size="icon" aria-label="확대">＋</Button>
        <Button variant="glass" size="icon" aria-label="축소">−</Button>
        <Button variant="glass" size="icon" aria-label="결과 전체 보기">⤢</Button>
        <Button variant="glass" size="icon" aria-label="내 위치">◎</Button>
      </ShellGlassPanel>
      {withBudget && (
        <ShellBudgetBadge
          budget={{ date: '2026-09-24', textSearchCalls: 3, textSearchCap: 30, detailsCalls: 0, detailsCap: 60 }}
          hideOnNarrow={false}
        />
      )}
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
      <div className="text-footnote text-text-secondary">경로에서 80m · 영업 확인 필요</div>
      <div className="flex gap-xs">
        <Badge variant="glass">경로 위 ✓</Badge>
        <Badge variant="condition-unknown">점심 영업 ?</Badge>
      </div>
    </ShellGlassPanel>
  )
}

/** 검수 지적(2026-09-25) 2·5번을 그대로 재현한 SearchDock 스텁 — 추천 줄(aboveSlot) → 캐릭터
 * 줄(agentSlot, 실제 자리 확보) → 유리판(손잡이·칩·입력줄) 순서. */
function DockStub({ sheetOpen, onToggleSheet }: { sheetOpen: boolean; onToggleSheet: () => void }) {
  return (
    <div className="flex w-full min-w-0 flex-col gap-float-gap">
      <div className="min-w-0 pl-[var(--size-char-lg-sm)] md:pl-[var(--size-char-lg)]">
        <div className="w-fit rounded-card border border-[var(--material-regular-border)] bg-[var(--material-regular-background)] px-m py-s text-sm">
          강남에서 판교 가는 길에 주차 편한 점심 식당
        </div>
      </div>
      <div
        className="relative z-float flex items-end pl-1.5"
        style={{ height: 'var(--size-char-lg-sm)', marginBottom: 'calc(-1 * var(--size-agent-overlap))' }}
      >
        <div
          className="rounded-full border border-[var(--material-regular-border)] bg-[var(--color-agent-interpreter)]"
          style={{ width: 'var(--size-char-lg-sm)', height: 'var(--size-char-lg-sm)' }}
          aria-label="캐릭터 자리"
        />
      </div>
      <ShellGlassPanel className="flex w-full min-w-0 flex-col gap-s p-s">
        <button
          type="button"
          onClick={onToggleSheet}
          className="flex h-11 w-full flex-col items-center justify-center gap-xs text-caption1 text-text-secondary md:hidden"
        >
          <span className="h-1 w-9 rounded-full bg-separator" aria-hidden />
          <span>{sheetOpen ? '결과 15 · 찜 0 (열림)' : '결과 15 · 찜 0'}</span>
        </button>
        <div className="flex min-w-0 gap-xs overflow-x-auto pl-[var(--size-char-sm)]">
          {echo.chips.map((c, i) => (
            <Badge key={i} variant="glass" className="shrink-0">
              {c.text}
            </Badge>
          ))}
        </div>
        <div className="flex min-w-0 items-center gap-s">
          <Button variant="glass" size="icon" aria-label="지난 질문">🕘</Button>
          <div className="h-11 flex-1 rounded-field bg-background-secondary px-m text-body leading-11">
            강남에서 판교 가는 길에 점심 먹을 곳
          </div>
          <Button size="icon" aria-label="보내기">↑</Button>
        </div>
      </ShellGlassPanel>
    </div>
  )
}

function ListStub() {
  return (
    <ShellGlassPanel className="flex h-full flex-col gap-s p-m">
      <div className="flex items-center gap-s text-headline">
        <span>결과 15곳</span>
        <Badge variant="glass" className="ml-auto">경로순</Badge>
      </div>
      <div className="rounded-sm border border-dashed border-separator p-s text-caption1 text-text-secondary">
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

function Frame({ listCollapsed: initialCollapsed = false, sheetOpen: initialOpen = false, hasResults = true, withBudget = true }: { listCollapsed?: boolean; sheetOpen?: boolean; hasResults?: boolean; withBudget?: boolean }) {
  const [listCollapsed, setListCollapsed] = React.useState(initialCollapsed)
  const [sheetOpen, setSheetOpen] = React.useState(initialOpen)
  return (
    <div className="relative h-[900px] w-full overflow-hidden">
      <MapBackdrop />
      <ShellOverlayFrame
        understood={<UnderstoodStub />}
        controls={<ControlsStub withBudget={withBudget} />}
        deck={<DeckStub />}
        dock={<DockStub sheetOpen={sheetOpen} onToggleSheet={() => setSheetOpen((v) => !v)} />}
        list={<ListStub />}
        listCollapsed={listCollapsed}
        sheetOpen={sheetOpen}
        hasResults={hasResults}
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

/** 넓은 화면(1024+) — 목록창 왼쪽 전체 높이, 가운데 줄이 목록창 오른쪽 남은 영역 정가운데,
 * 조작은 오른쪽 위 절대 배치(검수 지적 3번). */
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

/** 예산 배지 유무 비교 — 가운데 줄 중심이 안 흔들리는지 확인(검수 지적 3번). */
export const WideNoBudget: Story = {
  render: () => (
    <div className="mx-auto w-[1440px]">
      <Frame withBudget={false} />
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

/** 좁은 화면, 시트 열림 — 손잡이를 눌러 명령창 아래로 목록이 펼쳐지고, 카드 뭉치는 숨는다
 * (검수 지적 2번 — 도면 0절 "시트 열리면 카드 뭉치는 잠시 숨긴다"). */
export const NarrowSheetOpen: Story = {
  render: () => (
    <div className="mx-auto w-[390px]">
      <Frame sheetOpen />
    </div>
  ),
}

/** 결과가 없을 때 — 좁은 화면에서 목록 칸 자체가 생기지 않는다(검수 지적 2번). */
export const NarrowNoResults: Story = {
  render: () => (
    <div className="mx-auto w-[390px]">
      <Frame hasResults={false} />
    </div>
  ),
}
