import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { CONTEXT } from '../plans.fixtures'
import { PlanGaps } from './plan-gaps'

/** Neither income nor living limits: both gaps. */
const BARE = {
  ...CONTEXT,
  regularIncomes: [],
  incomeHistory: [],
  livingLimits: [],
  settings: { ...CONTEXT.settings, incomeOwn: null }
}

const meta = {
  title: 'Domains/Finance/Plans/PlanGaps',
  component: PlanGaps,
  args: { ctx: BARE },
  decorators: [
    (Story): ReactElement => (
      <div className="w-160">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof PlanGaps>

export default meta
type Story = StoryObj<typeof meta>

export const OnPage: Story = {}

/** Inside the empty state's card. */
export const InCard: Story = { args: { inCard: true } }

/** Nothing lacks: nothing drawn. */
export const Complete: Story = { args: { ctx: CONTEXT } }
