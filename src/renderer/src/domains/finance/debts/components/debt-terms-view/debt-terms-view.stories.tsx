import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { DEBT_CARD, DEBT_INSTALLMENT, DEBT_OWED, DEBT_PLAIN } from '../debts.fixtures'
import { DebtTermsView } from './debt-terms-view'

const meta = {
  title: 'Domains/Finance/Debts/DebtTermsView',
  component: DebtTermsView,
  args: { debt: DEBT_CARD },
  decorators: [
    (Story): ReactElement => (
      <div className="w-120">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof DebtTermsView>

export default meta
type Story = StoryObj<typeof meta>

export const Card: Story = {}
export const Installment: Story = { args: { debt: DEBT_INSTALLMENT } }
export const Plain: Story = { args: { debt: DEBT_PLAIN } }
export const Owed: Story = { args: { debt: DEBT_OWED } }
