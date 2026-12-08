import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ClientCard } from './'
import { CLIENT_AVOID, CLIENT_BARE, CLIENT_SUMMARY, PLATFORMS } from '../../crm.fixtures'
import { seeded } from '@/lib/storybook/seed'

const meta = {
  title: 'Domains/Crm/Client/ClientCard',
  component: ClientCard,
  args: { client: CLIENT_SUMMARY },
  decorators: [
    seeded([[['platforms', 'list'], PLATFORMS]]),
    (Story): ReactElement => (
      <div className="w-80">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ClientCard>

export default meta
type Story = StoryObj<typeof meta>

export const Active: Story = {}
/** No projects: one window «Проєктів ще немає». */
export const NearlyEmpty: Story = { args: { client: CLIENT_BARE } }
/** Overdue payments: the second window says «Прострочено» in warn. */
export const AvoidWithOverdue: Story = { args: { client: CLIENT_AVOID } }
/** Several currencies are never added up: the first one big, «+N» beside it, the exact sums on hover. */
export const ManyCurrencies: Story = {
  args: {
    client: {
      ...CLIENT_SUMMARY,
      paid: { USD: 120_000_000, EUR: 150, GBP: 900 },
      outstanding: { EUR: 2200 }
    }
  }
}
/** A narrow card puts the windows one under another. */
export const Narrow: Story = {
  decorators: [
    (Story): ReactElement => (
      <div className="w-60">
        <Story />
      </div>
    )
  ]
}
export const Lead: Story = { args: { client: { ...CLIENT_SUMMARY, status: 'lead' } } }
export const Archived: Story = { args: { client: { ...CLIENT_SUMMARY, status: 'archived' } } }
