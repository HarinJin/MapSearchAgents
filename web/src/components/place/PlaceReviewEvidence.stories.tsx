import type { Meta, StoryObj } from '@storybook/react-vite'
import { PlaceReviewEvidence } from './PlaceReviewEvidence'
import guideData from '@fixtures/guide-data.shibuya-ramen.json'

// 실제 구글 리뷰 원문(guide.sections[].evidence, 2026-07-09 실행분)을 리뷰 근거 카드 데이터로
// 재사용한다 — 새 리뷰 문장을 지어내지 않는다. signals는 그 실제 평점으로 §3.3 규칙대로 계산했다.
const evidence = guideData.guide.sections[0].evidence
const reviews = evidence.map((e) => ({ author: e.author, rating: e.rating, text: e.text, time: '최근', language: 'ko' }))
const lowCount = reviews.filter((r) => r.rating <= 2).length

const meta: Meta<typeof PlaceReviewEvidence> = {
  title: '장소/PlaceReviewEvidence',
  component: PlaceReviewEvidence,
  parameters: { layout: 'centered' },
  args: { onOpen: () => {}, onConfirm: () => {}, onCancel: () => {} },
}
export default meta
type Story = StoryObj<typeof PlaceReviewEvidence>

export const 접힘: Story = { args: { status: 'collapsed' } }
export const 비용확인: Story = { args: { status: 'confirm', estimatedCost: 0.025 } }
export const 가져오는중: Story = { args: { status: 'loading' } }
export const 결과표시: Story = {
  args: {
    status: 'loaded',
    reviews,
    signals: { polarized: lowCount > 0, koreanReviewTrend: '표본 기준 평균과 비슷함', keywords: ['현금', '웨이팅'] },
  },
}
export const 예산소진오류: Story = { args: { status: 'error', errorMessage: '오늘 리뷰 조회 예산을 다 썼어요 (60/60콜). 내일 다시 시도해주세요.' } }
