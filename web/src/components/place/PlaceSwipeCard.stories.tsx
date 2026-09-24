import type { Meta, StoryObj } from '@storybook/react-vite'
import { PlaceSwipeCard } from './PlaceSwipeCard'
import { computeDistributionContext } from '@/lib/format'
import routeData from '@fixtures/search-response.route.json'
import guideData from '@fixtures/guide-data.shibuya-ramen.json'
import type { EvidenceItem, Place } from '@/lib/api/types'

// fixtures JSON의 provider는 string으로 추론된다(리터럴 유니언 아님) — Place로 다시 좁힌다.
const kakaoPlace = routeData.response.places[1] as unknown as Place
const kakaoNote = routeData.meta.answer.placeNotes.find((n) => n.placeId === kakaoPlace.id)?.note
const kakaoEvidence = routeData.meta.answer.placeEvidence.find((e) => e.placeId === kakaoPlace.id)?.items as EvidenceItem[] | undefined

const googlePlace = guideData.places[0] as unknown as Place
const googleCtx = computeDistributionContext(guideData.places)

const meta: Meta<typeof PlaceSwipeCard> = {
  title: '장소/PlaceSwipeCard',
  component: PlaceSwipeCard,
  parameters: { layout: 'centered' },
}
export default meta
type Story = StoryObj<typeof PlaceSwipeCard>

export const 국내_카카오_경로검색: Story = {
  args: {
    place: kakaoPlace,
    index: 2,
    note: kakaoNote,
    evidence: kakaoEvidence?.map((item) => ({ ...item, label: routeData.meta.answer.conditions.find((c) => c.id === item.conditionId)?.label })),
    distanceMethod: null,
  },
}

export const 해외_구글_평점사진: Story = {
  args: {
    place: googlePlace,
    index: 1,
    note: googlePlace.editorialSummary,
    distributionCtx: googleCtx,
  },
}

export const 좁은화면_sm: Story = {
  args: { place: googlePlace, index: 1, note: googlePlace.editorialSummary, distributionCtx: googleCtx, size: 'sm' },
}
