import type { Meta, StoryObj } from '@storybook/react-vite'
import { OutboxNotice } from './outbox-notice'

const meta = {
  title: 'Mobile/OutboxNotice',
  component: OutboxNotice,
  args: { view: { problem: 'offline', notice: null } }
} satisfies Meta<typeof OutboxNotice>

export default meta
type Story = StoryObj<typeof meta>

export const Offline: Story = {}

export const Unsupported: Story = { args: { view: { problem: 'unsupported', notice: null } } }

export const Added: Story = {
  args: { view: { problem: null, notice: 'Додано у Vault: Нова ідея «Експорт у CSV»' } }
}
