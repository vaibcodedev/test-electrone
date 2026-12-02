import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Line } from './line'

const meta = {
  title: 'Domains/Finance/Plans/CountedLine',
  component: Line,
  args: { sign: '+', label: 'Дохід', value: 55_000, base: 'UAH' },
  decorators: [
    (Story): ReactElement => (
      <div className="w-120">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof Line>

export default meta
type Story = StoryObj<typeof meta>

export const Plus: Story = {}
export const Minus: Story = { args: { sign: '−', label: 'Регулярні платежі', value: 2400 } }
export const WithDetail: Story = {
  args: { detail: 'Медіана за 6 місяців, разом із регулярними доходами' }
}
export const Total: Story = {
  args: { sign: '=', label: 'Вільні гроші', value: 21_000, total: true }
}
