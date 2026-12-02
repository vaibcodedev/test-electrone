import type { ReactElement } from 'react'
import type { Decorator, Meta, StoryObj } from '@storybook/react-vite'
import { seeded } from '@/lib/storybook/seed-queries'
import { SETTINGS } from '../settings.fixtures'
import { UpdatesSection } from './updates-section'

const meta = {
  title: 'Domains/Settings/UpdatesSection',
  component: UpdatesSection,
  args: { settings: SETTINGS, set: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="w-3xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof UpdatesSection>

export default meta
type Story = StoryObj<typeof meta>

const status = (s: unknown): Decorator => seeded([[['updates', 'status', null], s]])

export const Idle: Story = { decorators: [status({ state: 'idle' })] }
export const Available: Story = {
  decorators: [status({ state: 'available', version: '0.1.0-beta.74' })]
}
export const Downloading: Story = { decorators: [status({ state: 'downloading', percent: 42 })] }
export const Ready: Story = { decorators: [status({ state: 'ready', version: '0.1.0-beta.74' })] }
export const Failed: Story = {
  decorators: [status({ state: 'error', message: 'Немає з’єднання' })]
}
export const Disabled: Story = {
  decorators: [status({ state: 'disabled', reason: 'Режим розробки' })]
}
