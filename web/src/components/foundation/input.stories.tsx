import type { Meta, StoryObj } from '@storybook/react-vite'

import { Input } from './input'

const meta = {
  title: 'foundation/Input',
  component: Input,
  parameters: { layout: 'padded' },
} satisfies Meta<typeof Input>

export default meta
type Story = StoryObj<typeof meta>

/** 글자 16px 이상(데스크톱에서도 줄이지 않음) — SearchQueryField가 이 위에 쌓인다. */
export const Default: Story = {
  args: { placeholder: '강남에서 판교 가는 길에 점심' },
}

export const WithValue: Story = {
  args: { defaultValue: '강남에서 판교 가는 길에 점심' },
}

export const Disabled: Story = {
  args: { placeholder: '보내는 중…', disabled: true },
}
