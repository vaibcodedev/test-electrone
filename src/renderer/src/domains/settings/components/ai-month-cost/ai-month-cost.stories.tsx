import type { Meta, StoryObj } from '@storybook/react-vite'
import { AI_STATUS, AI_STATUS_PAID } from '../../settings.fixtures'
import { AiMonthCost } from './'

const meta = {
  title: 'Domains/Settings/AiMonthCost',
  component: AiMonthCost,
  args: { status: AI_STATUS_PAID }
} satisfies Meta<typeof AiMonthCost>

export default meta
type Story = StoryObj<typeof meta>

/** Claude at the typical price, a few requests without usage, the previous month under it. */
export const Paid: Story = {}
/** The free tier: $0. */
export const Free: Story = { args: { status: AI_STATUS } }
/** No price known: tokens and requests only. */
export const NoPrice: Story = {
  args: {
    status: {
      ...AI_STATUS_PAID,
      month: { ...AI_STATUS_PAID.month, cost: 0, priced: 0, unpriced: 85 },
      price: { input: null, output: null, custom: null, typical: null, free: false }
    }
  }
}
/** The 1st of the month. */
export const Empty: Story = {
  args: { status: { ...AI_STATUS, month: { ...AI_STATUS.month, requests: 0 } } }
}
