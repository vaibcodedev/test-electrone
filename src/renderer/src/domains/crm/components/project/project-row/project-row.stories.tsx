import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ProjectRow } from './'
import { PLATFORMS, PROJECT, PROJECT_HOURLY, PROJECT_OVERDUE } from '../../crm.fixtures'
import { seeded } from '@/lib/storybook/seed'

const meta = {
  title: 'Domains/Crm/Project/ProjectRow',
  component: ProjectRow,
  args: { project: PROJECT },
  decorators: [
    seeded([[['platforms', 'list'], PLATFORMS]]),
    (Story): ReactElement => (
      <div className="max-w-3xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ProjectRow>

export default meta
type Story = StoryObj<typeof meta>

/** Due in two days: the «soon» tone. */
export const DueSoon: Story = {}
export const Hourly: Story = { args: { project: PROJECT_HOURLY } }
export const Overdue: Story = { args: { project: PROJECT_OVERDUE } }
export const WithoutClient: Story = { args: { showClient: false } }
export const Paused: Story = { args: { project: { ...PROJECT, status: 'paused' } } }
export const Done: Story = { args: { project: { ...PROJECT, status: 'done', dueAt: null } } }
export const LongTitle: Story = {
  args: {
    project: {
      ...PROJECT,
      title: 'Масштабна міграція застарілої монолітної системи обліку на мікросервісну архітектуру'
    }
  }
}
/** No price, nothing paid, no platform, no deadline: the words of the project header instead of zeros. */
export const NearlyEmpty: Story = {
  args: {
    project: {
      ...PROJECT,
      fixedPrice: 0,
      paidAmount: 0,
      paid: {},
      outstandingAmount: 0,
      platformId: null,
      platformName: null,
      clientName: null,
      dueAt: null,
      status: 'lead'
    }
  }
}
export const Overpaid: Story = {
  args: { project: { ...PROJECT, paidAmount: 3500, paid: { USD: 3500 }, outstandingAmount: 0 } }
}
export const Retainer: Story = {
  args: {
    project: {
      ...PROJECT,
      billing: 'retainer',
      fixedPrice: 800,
      retainerMonths: 6,
      earnedAmount: 4800,
      paidAmount: 4800,
      paid: { USD: 4800 },
      outstandingAmount: 0,
      status: 'done'
    }
  }
}
/** «Без оплати»: one window that says so instead of the money. */
export const NoBilling: Story = {
  args: { project: { ...PROJECT, billing: 'none', trackedMinutes: 750, dueAt: null } }
}
/** Paid in two currencies: the project's own first, «+1» and the exact sums in the tooltip. */
export const ManyCurrencies: Story = {
  args: { project: { ...PROJECT, paid: { USD: 1200, EUR: 150 } } }
}
/** The full width of a list: one line, the bars and windows in the same columns in every row. */
export const Wide: Story = {
  decorators: [
    (Story): ReactElement => (
      <div className="w-[60rem]">
        <Story />
      </div>
    )
  ]
}
/** Beside the AI chat: a stack. */
export const Narrow: Story = {
  decorators: [
    (Story): ReactElement => (
      <div className="w-80">
        <Story />
      </div>
    )
  ]
}
/** Sums of the limits: compact in the row, the exact ones in the tooltip. */
export const HugeSums: Story = {
  args: {
    project: {
      ...PROJECT,
      fixedPrice: 100_000_000,
      paidAmount: 55_000_000,
      paid: { USD: 55_000_000 },
      outstandingAmount: 45_000_000,
      clientName: 'Міжнародна корпорація глобальних рішень «Горизонт-Плюс»'
    }
  }
}
