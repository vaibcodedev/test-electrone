import type { Meta, StoryObj } from '@storybook/react-vite'
import { withSeed } from '@/lib/story/seed'
import { MONTH, SUBSCRIPTION_ROWS } from '../finance.fixtures'
import { SubscriptionsSection } from './subscriptions-section'

const meta = {
  title: 'Domains/Finance/SubscriptionsSection',
  component: SubscriptionsSection,
  args: { month: MONTH }
} satisfies Meta<typeof SubscriptionsSection>

export default meta
type Story = StoryObj<typeof meta>

const seeded = (
  rows: typeof SUBSCRIPTION_ROWS,
  all: typeof SUBSCRIPTION_ROWS
): ReturnType<typeof withSeed> =>
  withSeed([
    [['finance', 'subscriptionMonth', { month: MONTH }], rows],
    [['finance', 'subscriptions', null], all]
  ])

export const WithPayments: Story = { decorators: [seeded(SUBSCRIPTION_ROWS, SUBSCRIPTION_ROWS)] }
export const WithSwitchedOff: Story = {
  decorators: [
    seeded(SUBSCRIPTION_ROWS, [
      ...SUBSCRIPTION_ROWS,
      { ...SUBSCRIPTION_ROWS[0], id: 's9', active: false, title: 'Старий сервіс' }
    ])
  ]
}
export const Empty: Story = { decorators: [seeded([], [])] }
