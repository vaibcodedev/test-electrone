import type { Meta, StoryObj } from '@storybook/react-vite'
import { seeded } from '@/lib/storybook/seed-queries'
import { WEEK } from '../review.fixtures'
import { WeekArchive } from './week-archive'

const meta = {
  title: 'Domains/Review/WeekArchive',
  component: WeekArchive,
  args: { current: WEEK, onPick: () => undefined },
  decorators: [
    seeded([
      [
        ['review', 'list', null],
        [
          { weekStart: '2026-11-23', hasNotes: true },
          { weekStart: '2026-11-16', hasNotes: false },
          { weekStart: '2026-11-09', hasNotes: true }
        ]
      ]
    ])
  ]
} satisfies Meta<typeof WeekArchive>

export default meta
type Story = StoryObj<typeof meta>

/** Closed: the «Архів» button (the list loads the weeks when it opens). */
export const Default: Story = {}
