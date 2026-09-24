import type { Meta, StoryObj } from '@storybook/react-vite'
import { PlacePhoto } from './PlacePhoto'
import guideData from '@fixtures/guide-data.shibuya-ramen.json'
import routeData from '@fixtures/search-response.route.json'

const googlePlace = guideData.places[0]
const kakaoPlace = routeData.response.places[0]

const meta: Meta<typeof PlacePhoto> = {
  title: '장소/PlacePhoto',
  component: PlacePhoto,
  parameters: { layout: 'centered' },
}
export default meta
type Story = StoryObj<typeof PlacePhoto>

export const 카카오유형그림: Story = {
  args: {
    photoUrl: kakaoPlace.photoUrl,
    categoryCode: kakaoPlace.categoryCode,
    categoryName: kakaoPlace.categoryName,
    categoryGroupName: kakaoPlace.categoryGroupName,
    alt: kakaoPlace.displayName,
  },
  render: (args) => (
    <div className="h-40 w-56">
      <PlacePhoto {...args} className="h-full w-full" />
    </div>
  ),
}

export const 구글사진주소실패자리표시: Story = {
  args: {
    // guide-data 픽스처는 2026-07-09 앱 생성본이라 구글 키가 REDACTED된 원본 구글 URL을 그대로 담고
    // 있다(README fixtures 안내). 지금 백엔드는 /api/photo 대리 주소로 내려주므로 이 값은 스토리북에서
    // 항상 로드 실패 → onError 자리 표시로 전환되는 것을 보여준다.
    photoUrl: googlePlace.photoUrl,
    categoryCode: googlePlace.categoryCode,
    categoryName: googlePlace.categoryName,
    categoryGroupName: googlePlace.categoryGroupName,
    alt: googlePlace.displayName,
  },
  render: (args) => (
    <div className="h-40 w-56">
      <PlacePhoto {...args} className="h-full w-full" />
    </div>
  ),
}

export const 사진없음: Story = {
  args: { photoUrl: null, categoryCode: 'AT4', categoryName: '관광명소', categoryGroupName: '관광명소', alt: '사진 없는 장소' },
  render: (args) => (
    <div className="h-40 w-56">
      <PlacePhoto {...args} className="h-full w-full" />
    </div>
  ),
}
