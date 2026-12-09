import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { EXPENSE_CATEGORY_LABEL } from '@shared/domain/finance'
import { CONTEXT, FORECAST } from '../../plans.fixtures'
import { LivingLine } from './'

const meta = {
  title: 'Domains/Finance/Plans/LivingLine',
  component: LivingLine,
  args: {
    value: 18_000,
    base: FORECAST.base,
    living: CONTEXT.livingLimits.map((l) => ({
      title: EXPENSE_CATEGORY_LABEL[l.category],
      amount: l.amount,
      currency: l.currency
    })),
    suggestions: FORECAST.living.suggestions,
    onUpdateLimit: () => undefined
  },
  decorators: [
    (Story): ReactElement => (
      <ul className="w-130">
        <Story />
      </ul>
    )
  ]
} satisfies Meta<typeof LivingLine>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
/** No limits: the plan thinks nothing goes on food and transport. */
export const NoLimits: Story = { args: { living: [], suggestions: [] } }
