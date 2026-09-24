import type { ClarifyData, ClarifyOption } from '@/lib/api/types'
import { Button } from '@/components/foundation/button'
import { cn } from '@/lib/utils'

// 발주서 5절 search / 3-2 "되묻기 카드". DeckSlot이 카드 뭉치 대신 이 카드를 보여준다
// (README 4-2 understood.action="clarify"). 📍 내 위치는 출발지(origin)를 물을 때만 온다.
// 위치 좌표를 실제로 구하는 것(navigator.geolocation)은 이 부품이 하지 않는다 — 서버·전역
// 접근 금지 규칙(발주서 7절)에 따라 onSelectGeolocation이 좌표를 받아서 넘긴다.
//
// 검수 지적(2026-09-25) 8번 — "직접 입력"을 카드 안에 별도 입력칸으로 띄우면 입력칸이 두 개
// (카드 안 + 명령창)가 되어 헷갈린다. 이제 onRequestInput(option)만 부르고, 실제 타이핑은
// 명령창(SearchQueryField)에서 받는다 — 호출부(화면)가 명령창에 포커스를 옮기고 placeholder를
// "동네 이름(예: 판교)"로 바꾼 뒤, 사용자가 거기서 보내면 그 option으로 replyTo 요청을 만든다.
export interface SearchClarifyCardProps {
  clarify: ClarifyData
  /** "📍 지금 내 위치" 선택 — 좌표를 구하는 일은 호출부(화면)가 한다. */
  onSelectGeolocation: (option: ClarifyOption) => void
  /** "직접 입력" 선택 — 카드는 입력칸을 그리지 않는다. 호출부가 명령창에 포커스 + placeholder로 응답한다. */
  onRequestInput: (option: ClarifyOption) => void
  busy?: boolean
  className?: string
}

export function SearchClarifyCard({ clarify, onSelectGeolocation, onRequestInput, busy = false, className }: SearchClarifyCardProps) {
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
      {clarify.reason && <div className="text-footnote text-text-secondary">{clarify.reason}</div>}

      <div className="flex flex-col gap-s">
        {geoOption && (
          <Button variant="default" disabled={busy} onClick={() => onSelectGeolocation(geoOption)}>
            {geoOption.label}
          </Button>
        )}
        {inputOption && (
          <Button variant="glass" disabled={busy} onClick={() => onRequestInput(inputOption)}>
            {inputOption.label}
          </Button>
        )}
      </div>
    </div>
  )
}
