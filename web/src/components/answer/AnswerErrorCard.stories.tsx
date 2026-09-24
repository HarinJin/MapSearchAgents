import type { Meta, StoryObj } from '@storybook/react-vite'

import { AnswerErrorCard } from './AnswerErrorCard'

const meta = {
  title: 'answer/AnswerErrorCard',
  component: AnswerErrorCard,
  parameters: { layout: 'padded' },
} satisfies Meta<typeof AnswerErrorCard>

export default meta
type Story = StoryObj<typeof meta>

// fixtures/turn-events.recorded.json·example.json에는 아직 실제 error 이벤트 예시가 없다
// (녹화된 4개 시나리오 모두 성공 흐름). 메시지 문구는 fixtures/search-response.timeout-error.json의
// 실제 문구를 새 이벤트 모양(README 4-2 error{stage,message,recoverable,fallback})에 맞춰 옮겼다.
// → 보고에 "error 이벤트 실제 녹화본 없음" 남김.
export const RecoverableWithFallback: Story = {
  args: {
    error: {
      stage: 'understand',
      message: '이해하지 못했어요. 예: "강남역 근처 카페" 처럼 위치와 찾는 것을 함께 말해주세요.',
      recoverable: true,
      fallback: 'regex',
    },
    onRetry: () => alert('다시 시도'),
  },
}

export const AnswerFailedTemplateFallback: Story = {
  args: {
    error: {
      stage: 'verify',
      message: '답변을 쓰는 동안 시간이 초과됐어요.',
      recoverable: true,
      fallback: 'template',
    },
  },
}

export const NotRecoverable: Story = {
  args: {
    error: {
      stage: 'search',
      message: '지도 API 호출이 반복해서 실패했어요.',
      recoverable: false,
    },
    onRetry: () => alert('다시 시도'),
  },
}
