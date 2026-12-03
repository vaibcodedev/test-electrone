import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { PaymentsSection } from './payments-section'
import { PAYMENTS } from '../crm-work.fixtures'
import { inRecord } from '@/lib/storybook/in-record'

const meta = {
  title: 'Domains/Crm/Project/PaymentsSection',
  component: PaymentsSection,
  args: {
    projectId: 'p1',
    currency: 'USD',
    payments: PAYMENTS,
    billing: 'fixed',
    price: 3200
  },
  decorators: [
    inRecord(false),
    (Story): ReactElement => (
      <div className="max-w-3xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof PaymentsSection>

export default meta
type Story = StoryObj<typeof meta>

export const Stages: Story = {}
export const Empty: Story = { args: { payments: [] } }
export const Editing: Story = { decorators: [inRecord(true)] }
export const HourlyPayments: Story = { args: { billing: 'hourly', price: 0 } }
