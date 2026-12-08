import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { PROJECT, PROJECT_HOURLY, PROJECT_OVERDUE } from '../../crm.fixtures'
import { ProjectProgress } from './'

const meta = {
  title: 'Domains/Crm/Project/ProjectProgress',
  component: ProjectProgress,
  args: { p: PROJECT },
  decorators: [
    (Story): ReactElement => (
      <div className="w-72">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ProjectProgress>

export default meta
type Story = StoryObj<typeof meta>

/** Paid of the price and the deadline in two days (warn). */
export const Fixed: Story = {}
export const NoPrice: Story = { args: { p: { ...PROJECT, fixedPrice: 0, outstandingAmount: 0 } } }
/** Past the deadline: «мав бути …» in warn. */
export const Overdue: Story = { args: { p: PROJECT_OVERDUE } }
export const Hourly: Story = { args: { p: PROJECT_HOURLY } }
export const HourlyNotTracked: Story = { args: { p: { ...PROJECT_HOURLY, trackedMinutes: 0 } } }
export const Retainer: Story = {
  args: {
    p: {
      ...PROJECT,
      billing: 'retainer',
      fixedPrice: 800,
      retainerMonths: 6,
      earnedAmount: 4800,
      paidAmount: 4800
    }
  }
}
export const NoBilling: Story = { args: { p: { ...PROJECT, billing: 'none', dueAt: null } } }
