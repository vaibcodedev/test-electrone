import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { MoneyStatTile } from './money-stat-tile'

const meta = {
  title: 'Domains/Finance/MoneyStatTile',
  component: MoneyStatTile,
  args: { label: 'Дохід', value: { USD: 2220, UAH: 20_000 }, empty: 'ще немає оплат' },
  decorators: [
    (Story): ReactElement => (
      <div className="w-64">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof MoneyStatTile>

export default meta
type Story = StoryObj<typeof meta>

export const TwoCurrencies: Story = {}
export const WithHint: Story = { args: { value: { USD: 720 }, hint: 'Після комісії платформ' } }
export const Ink: Story = { args: { tone: 'ink' } }
export const Lime: Story = { args: { tone: 'lime' } }
export const Empty: Story = { args: { value: {} } }
export const Loading: Story = { args: { value: undefined } }
export const WithWarning: Story = {
  args: { warning: 'Є нерозпізнані платежі' }
}
