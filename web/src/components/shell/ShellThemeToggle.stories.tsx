import type { Meta, StoryObj } from '@storybook/react-vite'

import { ShellThemeToggle } from './ShellThemeToggle'

const meta: Meta<typeof ShellThemeToggle> = {
  title: 'shell/ShellThemeToggle',
  component: ShellThemeToggle,
  parameters: { layout: 'centered' },
}
export default meta

type Story = StoryObj<typeof ShellThemeToggle>

/** 눌러 보면 이 미리보기 전체(html의 data-theme)가 밝게/어둡게 바뀐다. */
export const Default: Story = {}
