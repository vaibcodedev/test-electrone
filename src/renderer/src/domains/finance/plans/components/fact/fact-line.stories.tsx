import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { CONTRIBUTION } from '../plans.fixtures'
import { FactLine } from './fact-line'

const meta = {
  title: 'Domains/Finance/Plans/FactLine',
  component: FactLine,
  args: {
    row: {
      id: 'c1',
      at: CONTRIBUTION.at,
      amount: CONTRIBUTION.amount,
      currency: CONTRIBUTION.currency,
      title: 'Відкладено',
      detail: CONTRIBUTION.note,
      inSaved: false,
      contribution: CONTRIBUTION
    },
    onEdit: () => undefined,
    onRemove: () => undefined
  },
  decorators: [
    (Story): ReactElement => (
      <ul className="w-120">
        <Story />
      </ul>
    )
  ]
} satisfies Meta<typeof FactLine>

export default meta
type Story = StoryObj<typeof meta>

export const Contribution: Story = {}
/** Recorded before «Уже відкладено» was last stated: change that field instead. */
export const InsideSaved: Story = {
  args: { row: { ...meta.args.row, inSaved: true } }
}
export const Repayment: Story = {
  args: {
    row: {
      id: 'p1',
      at: CONTRIBUTION.at,
      amount: 3000,
      currency: 'UAH',
      title: 'Платіж: Кредитка Mono',
      detail: null,
      inSaved: false
    }
  }
}
