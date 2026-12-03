import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { TimeSection } from './time-section'
import { ACTIVE as RUNNING } from '@/components/common/record/time-section/time-section.fixtures'
import { inRecord } from '@/lib/storybook/in-record'
import { seeded } from '@/lib/storybook/seed'

const meta = {
  title: 'Domains/Crm/Time/TimeSection',
  component: TimeSection,
  args: { projectId: 'p1', rate: 35, currency: 'USD', hourly: true },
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
export const WithRunningTimer: Story = { decorators: [seeded([[['timer', 'running'], RUNNING]])] }
export const Editing: Story = { decorators: [inRecord(true)] }
