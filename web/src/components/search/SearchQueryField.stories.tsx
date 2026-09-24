import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'

import { SearchQueryField } from './SearchQueryField'

const meta = {
  title: 'search/SearchQueryField',
  component: SearchQueryField,
  parameters: { layout: 'padded' },
  args: { value: '', onChange: () => {}, onSubmit: () => {} },
} satisfies Meta<typeof SearchQueryField>

export default meta
type Story = StoryObj<typeof meta>

function Controlled(props: Partial<React.ComponentProps<typeof SearchQueryField>>) {
  const [value, setValue] = React.useState(props.value ?? '')
  return (
    <div className="w-96">
      <SearchQueryField
        value={value}
        onChange={setValue}
        onSubmit={() => alert(`전송: ${value}`)}
        {...props}
      />
    </div>
  )
}

export const Empty: Story = {
  render: () => <Controlled />,
}

export const WithValue: Story = {
  render: () => <Controlled value="강남에서 판교 가는 길에 점심" />,
}

/** 기다리는 중에도 입력은 계속 받는다(README 10절). */
export const Busy: Story = {
  render: () => <Controlled busy value="" />,
}
