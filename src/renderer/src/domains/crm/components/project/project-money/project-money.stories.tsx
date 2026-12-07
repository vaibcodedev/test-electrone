import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { PROJECT, PROJECT_HOURLY } from '../../crm.fixtures'
import { ProjectMoney } from './'

const meta = {
  title: 'Domains/Crm/Project/ProjectMoney',
  component: ProjectMoney,
  args: { p: PROJECT },
  decorators: [
    (Story): ReactElement => (
      <div className="w-72">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ProjectMoney>

export default meta
type Story = StoryObj<typeof meta>

/** Paid of the price, the bar, «чекаємо»; the share after the fee is in the line's tooltip. */
export const Fixed: Story = {}
export const NoPrice: Story = { args: { p: { ...PROJECT, fixedPrice: 0, outstandingAmount: 0 } } }
export const Overpaid: Story = {
  args: { p: { ...PROJECT, paidAmount: 3500, paid: { USD: 3500 }, outstandingAmount: 0 } }
}
export const Hourly: Story = { args: { p: PROJECT_HOURLY } }
export const HourlyNotTracked: Story = { args: { p: { ...PROJECT_HOURLY, trackedMinutes: 0 } } }
export const Retainer: Story = {
  args: { p: { ...PROJECT, billing: 'retainer', fixedPrice: 800, retainerMonths: 6 } }
}
export const NoBilling: Story = { args: { p: { ...PROJECT, billing: 'none' } } }
