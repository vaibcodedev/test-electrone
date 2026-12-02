import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { SETTINGS } from '../settings.fixtures'
import { SystemSection } from './system-section'

const meta = {
  title: 'Domains/Settings/SystemSection',
  component: SystemSection,
  args: { settings: SETTINGS, set: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="w-3xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof SystemSection>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const AllOn: Story = {
  args: { settings: { ...SETTINGS, launchAtLogin: true, startHidden: true, closeToTray: true } }
}
