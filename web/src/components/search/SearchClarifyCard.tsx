import * as React from 'react'

import type { ClarifyData, ClarifyOption } from '@/lib/api/types'
import { Button } from '@/components/foundation/button'
import { Input } from '@/components/foundation/input'
import { cn } from '@/lib/utils'

// 발주서 5절 search / 3-2 "되묻기 카드". DeckSlot이 카드 뭉치 대신 이 카드를 보여준다
// (README 4-2 understood.action="clarify"). 📍 내 위치는 출발지(origin)를 물을 때만 온다.
// 위치 좌표를 실제로 구하는 것(navigator.geolocation)은 이 부품이 하지 않는다 — 서버·전역
// 접근 금지 규칙(발주서 7절)에 따라 onSelectGeolocation이 좌표를 받아서 넘긴다.
export interface SearchClarifyCardProps {
  clarify: ClarifyData
  /** "📍 지금 내 위치" 선택 — 좌표를 구하는 일은 호출부(화면)가 한다. */
  onSelectGeolocation: (option: ClarifyOption) => void
  /** "직접 입력" 선택 후 텍스트를 확정했을 때. */
  onSubmitInput: (text: string, option: ClarifyOption) => void
  busy?: boolean
  className?: string
}

export function SearchClarifyCard({ clarify, onSelectGeolocation, onSubmitInput, busy = false, className }: SearchClarifyCardProps) {
  const [inputMode, setInputMode] = React.useState(false)
  const [text, setText] = React.useState('')

  const inputOption = clarify.options.find((o) => o.type === 'input')
  const geoOption = clarify.options.find((o) => o.type === 'geolocation')

  return (
    <div
      className={cn(
        'flex w-full max-w-[var(--size-card-w-sm)] flex-col gap-m rounded-card border border-[var(--material-regular-border)] bg-[var(--material-regular-background)] p-m text-center shadow-elevation2 backdrop-blur-[var(--material-regular-blur)] md:max-w-[var(--size-card-w)]',
        className,
      )}
    >
      <div className="text-title3">{clarify.question}</div>
      {clarify.reason && <div className="text-footnote text-label-secondary">{clarify.reason}</div>}

      {!inputMode && (
        <div className="flex flex-col gap-s">
          {geoOption && (
            <Button variant="default" disabled={busy} onClick={() => onSelectGeolocation(geoOption)}>
              {geoOption.label}
            </Button>
          )}
          {inputOption && (
            <Button variant="glass" disabled={busy} onClick={() => setInputMode(true)}>
              {inputOption.label}
            </Button>
          )}
        </div>
      )}

      {inputMode && inputOption && (
        <form
          className="flex gap-s"
          onSubmit={(e) => {
            e.preventDefault()
            if (text.trim()) onSubmitInput(text.trim(), inputOption)
          }}
        >
          <Input
            autoFocus
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="동네 이름을 입력해 주세요"
            disabled={busy}
          />
          <Button type="submit" disabled={busy || !text.trim()}>
            확인
          </Button>
        </form>
      )}
    </div>
  )
}
