// 말풍선. 발주서 5절 agent: "AgentBubble(진행 문구)", 와이어프레임 3절 "지금 캐릭터의 진행
// 문구 / 결과 도착 후에는 답변 요약 한 줄. 누르면 답변 카드 전체". 2줄 말줄임(W12 줄수 정책).
import { cn } from '@/lib/utils'

export interface AgentBubbleProps {
  /** 말하는 캐릭터 이름(작은 라벨). 코드 단계만 돌 때는 비워도 된다. */
  name?: string | null
  text: string
  onClick?: () => void
  className?: string
}

export function AgentBubble({ name, text, onClick, className }: AgentBubbleProps) {
  const Comp = onClick ? 'button' : 'div'
  return (
    <Comp
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={cn(
        // ShellOverlayFrame(부품공 A)이 조상에 pointer-events:none을 두므로 뿌리에서 다시 켠다(검수 지시 1번, 치명).
        'pointer-events-auto max-w-[16.25rem] rounded-[var(--radius-bubble-tail)] border border-[var(--material-regular-border)] bg-[var(--material-regular-background)] px-3 py-2 text-left text-[var(--type-footnote-size)] leading-snug text-[var(--color-label-primary)] shadow-[var(--shadow-elevation1)] backdrop-blur-[var(--material-regular-blur)]',
        onClick && 'cursor-pointer transition-transform active:scale-[0.98]',
        className,
      )}
    >
      {name ? <b className="mb-0.5 block text-[var(--type-caption2-size)] font-semibold text-[var(--color-label-secondary)]">{name}</b> : null}
      <span className="line-clamp-2">{text}</span>
    </Comp>
  )
}
