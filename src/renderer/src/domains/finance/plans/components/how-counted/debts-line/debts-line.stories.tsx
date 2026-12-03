import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { CONTEXT } from '../../plans.fixtures'
import { DebtsLine } from './debts-line'

const meta = {
  title: 'Domains/Finance/Plans/DebtsLine',
  component: DebtsLine,
  args: {
    value: 7120,
    base: 'UAH',
    owed: CONTEXT.owed,
    rows: [
      { title: 'Кредитка Mono', amount: 1120, currency: 'UAH' },
      { title: 'Розстрочка на ноутбук', amount: 5000, currency: 'UAH' },
      { title: 'Позика від Андрія', amount: 1000, currency: 'UAH' }
    ]
  },
  decorators: [
    (Story): ReactElement => (
      <div className="w-130">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof DebtsLine>

export default meta
type Story = StoryObj<typeof meta>

export const WithDebts: Story = {}
export const NoOwedToMe: Story = { args: { owed: [] } }
export const NoDebts: Story = { args: { value: 0, rows: [], owed: [] } }
