import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { addDays, format, startOfWeek } from 'date-fns'
import { WeeklyChart, type WeekRow } from './'

const KEYS = ['sent', 'replied'] as const
const CONFIG = {
  sent: { label: 'Надіслано', color: 'var(--chart-1)' },
  replied: { label: 'Відповіли', color: 'var(--chart-2)' }
}
const start = startOfWeek(new Date(2026, 11, 14), { weekStartsOn: 1 })
const weeks = (counts: [number, number][]): WeekRow<(typeof KEYS)[number]>[] =>
  counts.map(([sent, replied], i) => ({
    week: format(addDays(start, (i - counts.length + 1) * 7), 'yyyy-MM-dd'),
    sent,
    replied
  }))

const meta = {
  title: 'Common/Data/WeeklyChart',
  component: WeeklyChart<(typeof KEYS)[number]>,
  args: {
    title: 'За тижнями',
    meta: 'Скільки відгуків надіслано й на скільки відповіли',
    config: CONFIG,
    keys: KEYS,
    weeks: weeks([
      [4, 1],
      [7, 2],
      [3, 0],
      [9, 4],
      [6, 3],
      [2, 1],
      [8, 2],
      [5, 2],
      [11, 5],
      [4, 1],
      [6, 2],
      [7, 3],
      [3, 1]
    ])
  },
  decorators: [
    (Story): ReactElement => (
      <div className="w-160 max-w-full">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof WeeklyChart<(typeof KEYS)[number]>>

export default meta
type Story = StoryObj<typeof meta>

/** 90 days: thirteen weeks, the ticks thin out instead of overlapping. */
export const NinetyDays: Story = {}
/** Only the last week has anything: the other slots keep the baseline, the bars stay 24px. */
export const OneWeek: Story = {
  args: {
    weeks: weeks([
      [0, 0],
      [0, 0],
      [0, 0],
      [0, 0],
      [2, 1]
    ])
  }
}
