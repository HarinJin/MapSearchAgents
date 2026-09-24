import type { Meta, StoryObj } from '@storybook/react-vite'
import { PlaceEvidenceBadge } from './PlaceEvidenceBadge'
import kidsData from '@fixtures/search-response.kids.json'
import type { EvidenceItem } from '@/lib/api/types'

const items = kidsData.meta.answer.placeEvidence[0].items as EvidenceItem[]
const conditions = kidsData.meta.answer.conditions
const labelFor = (id: string) => conditions.find((c) => c.id === id)?.label ?? id

const meta: Meta<typeof PlaceEvidenceBadge> = {
  title: '장소/PlaceEvidenceBadge',
  component: PlaceEvidenceBadge,
  parameters: { layout: 'centered' },
}
export default meta
type Story = StoryObj<typeof PlaceEvidenceBadge>

export const 충족_API: Story = { args: { item: items[0], label: labelFor(items[0].conditionId) } }
export const 확인불가_API: Story = { args: { item: items[1], label: labelFor(items[1].conditionId) } }
export const 추정_LLM: Story = {
  args: { item: { conditionId: 'kid-friendly', status: 'unknown', evidence: '리뷰 데이터 없음', source: 'inference' }, label: '아이 동반 친화적인 카페' },
}
export const 리뷰근거_가능성있음: Story = {
  args: { item: { conditionId: 'solo', status: 'likely', evidence: '리뷰에 "1인 카운터석" 언급', source: 'review' }, label: '혼밥 적합' },
}
