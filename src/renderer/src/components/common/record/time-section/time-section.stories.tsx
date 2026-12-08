import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { TimeSection } from './time-section'
import { ACTIVE } from './time-section.fixtures'
import { inRecord } from '@/lib/storybook/in-record'
import { seeded } from '@/lib/storybook/seed'

/** «Облік часу» of a record: the timer, «Вручну», the history by day and the total. */
const meta = {
  title: 'Common/Record/Time/TimeSection',
  component: TimeSection,
  args: {
    target: { type: 'project', id: 'p1' },
    showBillable: false,
    emptyText: 'Часу ще не записано'
  },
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

export const Empty: Story = {}
export const Billable: Story = {
  args: { showBillable: true, money: { rate: 35, currency: 'USD' } }
}
export const WithRunningTimer: Story = { decorators: [seeded([[['timer', 'running'], ACTIVE]])] }
export const Editing: Story = { decorators: [inRecord(true)] }
/** In a sheet among small labels (a card, a local project): the caption heading, the start bar off. */
export const InSheet: Story = { args: { heading: 'label', withStart: false } }
