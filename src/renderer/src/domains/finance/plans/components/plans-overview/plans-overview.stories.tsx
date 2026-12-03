import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { seeded } from '@/lib/storybook/seed'
import { CONTEXT } from '../plans.fixtures'
import { PlansOverview } from './plans-overview'

const meta = {
  title: 'Domains/Finance/Plans/PlansOverview',
  component: PlansOverview,
  decorators: [
    (Story): ReactElement => (
      <div className="w-200">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof PlansOverview>

export default meta
type Story = StoryObj<typeof meta>

export const WithPlans: Story = {
  decorators: [seeded([[['plans', 'context', null], CONTEXT]])]
}
export const OnePlan: Story = {
  decorators: [
    seeded([[['plans', 'context', null], { ...CONTEXT, plans: CONTEXT.plans.slice(0, 1) }]])
  ]
}
/** No plans: the card renders nothing. */
export const NoPlans: Story = {
  decorators: [seeded([[['plans', 'context', null], { ...CONTEXT, plans: [] }]])]
}
