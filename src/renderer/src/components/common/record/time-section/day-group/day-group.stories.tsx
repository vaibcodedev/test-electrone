import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { DayGroup } from './day-group'
import { inRecord } from '@/lib/storybook/in-record'
import { RECORDS as ENTRIES } from '../time-section.fixtures'

const many = Array.from({ length: 8 }, (_, i) => ({
  ...ENTRIES[0],
  id: `m${i}`,
  description: `Завдання №${i + 1}`
}))

const meta = {
  title: 'Common/Record/Time/DayGroup',
  component: DayGroup,
  args: {
    day: '2026-11-24',
    entries: ENTRIES,
    rate: 35,
    currency: 'USD',
    showBillable: true
  },
  decorators: [
    inRecord(false),
    (Story): ReactElement => (
      <div className="max-w-2xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof DayGroup>

export default meta
type Story = StoryObj<typeof meta>

export const Hourly: Story = {}
export const WithoutRate: Story = { args: { rate: 0, showBillable: false } }
export const ManyEntries: Story = { args: { entries: many } }
export const EditMode: Story = { decorators: [inRecord(true)] }
