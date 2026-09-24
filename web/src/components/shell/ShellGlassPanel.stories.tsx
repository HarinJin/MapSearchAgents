import type { Meta, StoryObj } from '@storybook/react-vite'

import { ShellGlassPanel } from './ShellGlassPanel'

const meta = {
  title: 'shell/ShellGlassPanel',
  component: ShellGlassPanel,
  parameters: { layout: 'padded', backgrounds: { default: 'map' } },
} satisfies Meta<typeof ShellGlassPanel>

export default meta
type Story = StoryObj<typeof meta>

function OnMap({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-64 items-center justify-center bg-[var(--color-map-style-land)] p-xxl">
      {children}
    </div>
  )
}

/** 4등급(ultraThin/thin/regular/thick) — 뒤를 얼마나 가리는지 비교. */
export const Tiers: Story = {
  render: () => (
    <OnMap>
      <div className="flex gap-m">
        <ShellGlassPanel tier="ultraThin" className="p-m text-sm">
          ultraThin
        </ShellGlassPanel>
        <ShellGlassPanel tier="thin" className="p-m text-sm">
          thin
        </ShellGlassPanel>
        <ShellGlassPanel tier="regular" className="p-m text-sm">
          regular
        </ShellGlassPanel>
        <ShellGlassPanel tier="thick" className="p-m text-sm">
          thick
        </ShellGlassPanel>
      </div>
    </OnMap>
  ),
}

export const AsDock: Story = {
  render: () => (
    <OnMap>
      <ShellGlassPanel tier="regular" className="w-[var(--size-dock-w)] p-s text-sm">
        SearchDock이 얹히는 자리
      </ShellGlassPanel>
    </OnMap>
  ),
}
