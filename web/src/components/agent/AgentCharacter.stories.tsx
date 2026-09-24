// 4명 × 상태 6가지(발주서 5절 "AgentCharacter ... 상태 6가지"). 캐릭터 데이터는
// web/src/lib/cast.ts CAST(발주서 정본 web/wireframes/cast.js를 옮긴 것)를 그대로 쓴다.
import type { Meta, StoryObj } from '@storybook/react-vite'

import { CAST } from '@/lib/cast'

import { AgentCharacter } from './AgentCharacter'

import type { EyeRigStateName } from './eyeRig'

const meta: Meta<typeof AgentCharacter> = {
  title: 'agent/AgentCharacter',
  component: AgentCharacter,
  parameters: { layout: 'centered' },
}
export default meta

type Story = StoryObj<typeof AgentCharacter>

function makeStory(castId: (typeof CAST)[number]['id'], state: EyeRigStateName): Story {
  const cast = CAST.find((c) => c.id === castId)!
  return { args: { cast, state, size: 'lg' } }
}

// 통역사(사전) × 상태 6
export const Interpreter_Idle: Story = makeStory('interpreter', 'idle')
export const Interpreter_Think: Story = makeStory('interpreter', 'think')
export const Interpreter_Work: Story = makeStory('interpreter', 'work')
export const Interpreter_Pleased: Story = makeStory('interpreter', 'pleased')
export const Interpreter_Sheepish: Story = makeStory('interpreter', 'sheepish')
export const Interpreter_Skipped: Story = makeStory('interpreter', 'skipped')

// 검수원(돋보기) × 상태 6
export const Inspector_Idle: Story = makeStory('inspector', 'idle')
export const Inspector_Think: Story = makeStory('inspector', 'think')
export const Inspector_Work: Story = makeStory('inspector', 'work')
export const Inspector_Pleased: Story = makeStory('inspector', 'pleased')
export const Inspector_Sheepish: Story = makeStory('inspector', 'sheepish')
export const Inspector_Skipped: Story = makeStory('inspector', 'skipped')

// 조언가(말풍선) × 상태 6
export const Advisor_Idle: Story = makeStory('advisor', 'idle')
export const Advisor_Think: Story = makeStory('advisor', 'think')
export const Advisor_Work: Story = makeStory('advisor', 'work')
export const Advisor_Pleased: Story = makeStory('advisor', 'pleased')
export const Advisor_Sheepish: Story = makeStory('advisor', 'sheepish')
export const Advisor_Skipped: Story = makeStory('advisor', 'skipped')

// 기록원(수첩) × 상태 6
export const Recorder_Idle: Story = makeStory('recorder', 'idle')
export const Recorder_Think: Story = makeStory('recorder', 'think')
export const Recorder_Work: Story = makeStory('recorder', 'work')
export const Recorder_Pleased: Story = makeStory('recorder', 'pleased')
export const Recorder_Sheepish: Story = makeStory('recorder', 'sheepish')
export const Recorder_Skipped: Story = makeStory('recorder', 'skipped')

// 크기 3단 한눈에 보기
export const AllSizes: Story = {
  name: '크기 3단(lg/lg-sm/sm)',
  render: () => {
    const cast = CAST[0]
    return (
      <div style={{ display: 'flex', gap: 24, alignItems: 'flex-end' }}>
        <AgentCharacter cast={cast} state="idle" size="lg" />
        <AgentCharacter cast={cast} state="idle" size="lg-sm" />
        <AgentCharacter cast={cast} state="idle" size="sm" />
      </div>
    )
  },
}
