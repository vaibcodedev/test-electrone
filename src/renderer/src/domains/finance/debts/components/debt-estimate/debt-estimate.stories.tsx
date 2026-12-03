import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { DEBT_CARD, DEBT_INSTALLMENT, DEBT_PLAIN } from '../debts.fixtures'
import { DebtEstimate } from './debt-estimate'

const meta = {
  title: 'Domains/Finance/Debts/DebtEstimate',
  component: DebtEstimate,
  args: { debt: DEBT_CARD },
  decorators: [
    (Story): ReactElement => (
      <div className="w-140 @container">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof DebtEstimate>

export default meta
type Story = StoryObj<typeof meta>

export const Card: Story = {}
export const Installment: Story = { args: { debt: DEBT_INSTALLMENT } }
/** A friend's debt with a due date: the payment that closes it by then. */
export const WithDueDate: Story = { args: { debt: DEBT_PLAIN } }
