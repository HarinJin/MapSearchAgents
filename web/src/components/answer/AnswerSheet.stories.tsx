import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'

import recorded from '@fixtures/turn-events.recorded.json'
import type { Answer, TurnEvent } from '@/lib/api/types'
import { Button } from '@/components/foundation/button'

import { AnswerSheet } from './AnswerSheet'

const meta = {
  title: 'answer/AnswerSheet',
  component: AnswerSheet,
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof AnswerSheet>

export default meta
type Story = StoryObj<typeof meta>

const routeTurn = (recorded as { scenarios: Record<string, { turns: { events: TurnEvent[] }[] }> }).scenarios['1']
  .turns[0]
const REAL_ANSWER = routeTurn.events.find((e) => e.type === 'answer')!.data as Answer
const REAL_PLACES_COUNT = (routeTurn.events.find((e) => e.type === 'places')!.data as { response: { places: unknown[] } })
  .response.places.length

function Toggle({ answer, placesCount }: { answer: Answer; placesCount: number }) {
  const [open, setOpen] = React.useState(true)
  return (
    <div className="p-l">
      <Button onClick={() => setOpen(true)}>답변 다시 열기</Button>
      <AnswerSheet
        answer={answer}
        placesCount={placesCount}
        open={open}
        onOpenChange={setOpen}
        onSelectSuggestion={(q) => alert(`전송: ${q}`)}
      />
    </div>
  )
}

/** 실제 answer(시나리오 1, 강남→판교 경로) — 개수는 answer.summary가 아니라 places.length(15)로. */
export const Default: Story = {
  render: () => <Toggle answer={REAL_ANSWER} placesCount={REAL_PLACES_COUNT} />,
}

/** 결과 조정 칩이 없을 때(README 3-2 — 빈 배열일 수 있음). */
export const NoSuggestions: Story = {
  render: () => <Toggle answer={{ ...REAL_ANSWER, suggestions: [] }} placesCount={REAL_PLACES_COUNT} />,
}

/** 한계 안내가 없을 때. */
export const NoLimitations: Story = {
  render: () => <Toggle answer={{ ...REAL_ANSWER, limitations: [] }} placesCount={REAL_PLACES_COUNT} />,
}
