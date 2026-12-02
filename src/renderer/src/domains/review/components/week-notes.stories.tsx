import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { PLAN, WEEK } from '../review.fixtures'
import { WeekNotes } from './week-notes'

const meta = {
  title: 'Domains/Review/WeekNotes',
  component: WeekNotes,
  args: {
    weekStart: WEEK,
    summary: 'Закрив реліз, але **не встиг** з документацією.',
    plan: PLAN
  },
  decorators: [
    (Story): ReactElement => (
      <div className="grid w-4xl grid-cols-12 gap-3">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof WeekNotes>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Empty: Story = { args: { summary: '', plan: '' } }
