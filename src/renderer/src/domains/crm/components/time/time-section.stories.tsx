import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { TimeSection } from './time-section'
import { RUNNING } from '../crm-work.fixtures'
import { inRecord, seed } from '../crm.decorators'

const meta = {
  title: 'Domains/Crm/Time/TimeSection',
  component: TimeSection,
  args: { projectId: 'p1', rate: 35, currency: 'USD', hourly: true, totalMinutes: 3600 },
  decorators: [
    inRecord(false),
    (Story): ReactElement => (
      <div className="max-w-2xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof TimeSection>

export default meta
type Story = StoryObj<typeof meta>

export const Hourly: Story = {}
export const Secondary: Story = { args: { hourly: false, secondary: true } }
export const Unpaid: Story = { args: { hourly: false, unpaid: true } }
export const WithRunningTimer: Story = { decorators: [seed([[['time', 'running'], RUNNING]])] }
export const Editing: Story = { decorators: [inRecord(true)] }
