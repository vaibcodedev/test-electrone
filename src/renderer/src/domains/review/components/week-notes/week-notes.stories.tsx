import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { PageGrid } from '@/components/layouts/page-grid'
import { PLAN, WEEK } from '../../review.fixtures'
import { WeekNotes } from './'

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
      <PageGrid className="w-4xl">
        <Story />
      </PageGrid>
    )
  ]
} satisfies Meta<typeof WeekNotes>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Empty: Story = { args: { summary: '', plan: '' } }
