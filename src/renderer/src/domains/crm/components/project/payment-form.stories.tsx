import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { PaymentForm } from './payment-form'
import { PAYMENTS } from '../crm-work.fixtures'
import { inRecord } from '@/lib/storybook/in-record'

const meta = {
  title: 'Domains/Crm/Project/PaymentForm',
  component: PaymentForm,
  args: { projectId: 'p1', currency: 'USD', stage: true, remaining: 800, onDone: () => undefined },
  decorators: [
    inRecord(true),
    (Story): ReactElement => (
      <div className="max-w-3xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof PaymentForm>

export default meta
type Story = StoryObj<typeof meta>

export const NewStage: Story = {}
export const NewPayment: Story = { args: { stage: false, remaining: undefined } }
export const EditExisting: Story = { args: { initial: PAYMENTS[1] } }
