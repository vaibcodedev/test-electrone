import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ClientCard } from './client-card'
import { CLIENT_AVOID, CLIENT_BARE, CLIENT_SUMMARY, PLATFORMS } from '../crm.fixtures'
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
export const NearlyEmpty: Story = { args: { client: CLIENT_BARE } }
export const AvoidWithOverdue: Story = { args: { client: CLIENT_AVOID } }
export const Lead: Story = { args: { client: { ...CLIENT_SUMMARY, status: 'lead' } } }
export const Archived: Story = { args: { client: { ...CLIENT_SUMMARY, status: 'archived' } } }
