import * as React from 'react'

import { Input } from '@/components/foundation/input'

// 발주서 5절 search / 3-2 "입력창". 작업 중에도 입력을 허용한다(README 10절 결정 —
// "입력 허용, 이전 질문 취소"가 기본값). 16px 이상 글자는 foundation Input이 이미 보장한다.
export interface SearchQueryFieldProps {
  value: string
  onChange: (value: string) => void
  onSubmit: () => void
  /** 보내는 중이어도 입력 자체는 막지 않는다 — placeholder만 바꿔 상태를 알린다. */
  busy?: boolean
  placeholder?: string
  disabled?: boolean
  className?: string
}

export function SearchQueryField({
  value,
  onChange,
  onSubmit,
  busy = false,
  placeholder = '무엇을 찾을까요?',
  disabled = false,
  className,
}: SearchQueryFieldProps) {
  return (
    <Input
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && !e.nativeEvent.isComposing && value.trim()) {
          e.preventDefault()
          onSubmit()
        }
      }}
      placeholder={busy ? '답을 찾는 중이에요…' : placeholder}
      disabled={disabled}
      aria-busy={busy}
      className={className}
      style={{ border: 0, background: 'var(--color-fill-tertiary)' }}
    />
  )
}
