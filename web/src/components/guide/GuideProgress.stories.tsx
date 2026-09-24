import type { Meta, StoryObj } from '@storybook/react-vite'
import { GuideProgress } from './GuideProgress'
import guideEventsData from '@fixtures/guide-events.recorded.json'
import type { GuideEvent } from '@/lib/api/types'

const events = guideEventsData.guideEvents as GuideEvent[]
const collectMid = events.find((e) => e.type === 'stage.status' && e.data.stage === 'guide.collect' && e.data.progress?.done === 5)
const collectDone = [...events].reverse().find((e) => e.type === 'stage.status' && e.data.stage === 'guide.collect' && e.data.status === 'done')
const writeWorking = events.find((e) => e.type === 'stage.status' && e.data.stage === 'guide.write' && e.data.status === 'working')

const meta: Meta<typeof GuideProgress> = {
  title: '가이드/GuideProgress',
  component: GuideProgress,
  parameters: { layout: 'centered' },
  render: (args) => (
    <div className="w-80">
      <GuideProgress {...args} />
    </div>
  ),
}
export default meta
type Story = StoryObj<typeof GuideProgress>

export const 리뷰수집중: Story = {
  args: { stage: 'collect', message: collectMid?.type === 'stage.status' ? collectMid.data.message : undefined, progress: collectMid?.type === 'stage.status' ? collectMid.data.progress : undefined, elapsedSeconds: 3 },
}
export const 수집완료직후: Story = {
  args: { stage: 'collect', message: collectDone?.type === 'stage.status' ? collectDone.data.message : '리뷰 모으기 완료', progress: { done: 10, total: 10 }, elapsedSeconds: 3 },
}
export const 가이드작성중: Story = {
  args: { stage: 'write', message: writeWorking?.type === 'stage.status' ? writeWorking.data.message : '가이드를 적는 중', elapsedSeconds: 96, estimatedSeconds: 218 },
}
export const 작성실패_수집결과는유효: Story = {
  args: { stage: 'write', elapsedSeconds: 200, error: { stage: 'guide.write', message: '가이드 작성에 실패했어요.', recoverable: true } },
}
