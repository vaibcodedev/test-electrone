import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { seeded } from '@/lib/storybook/seed-queries'
import { SETTINGS } from '../settings.fixtures'
import { TimerSection } from './timer-section'

const meta = {
  title: 'Domains/Settings/TimerSection',
  component: TimerSection,
  decorators: [
    (Story): ReactElement => (
      <div className="w-3xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof TimerSection>

export default meta
type Story = StoryObj<typeof meta>

/** The default: asked after 10 minutes away. */
export const Default: Story = { decorators: [seeded([[['settings', 'get', null], SETTINGS]])] }
/** Switched off: «Не питати». */
export const Off: Story = {
  decorators: [seeded([[['settings', 'get', null], { ...SETTINGS, timerIdleMinutes: 0 }]])]
}
