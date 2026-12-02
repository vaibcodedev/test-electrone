import type { Meta, StoryObj } from '@storybook/react-vite'
import { TermBadge } from './term-badge'
import { CREDENTIALS } from '../crm-work.fixtures'

const DAY = 86_400_000
const [, , , apiKey, hosting] = CREDENTIALS

const meta = {
  title: 'Domains/Crm/Credentials/TermBadge',
  component: TermBadge,
  args: { item: apiKey }
} satisfies Meta<typeof TermBadge>

export default meta
type Story = StoryObj<typeof meta>

/** Within 14 days: the warning tone. */
export const Soon: Story = {}
export const Later: Story = {
  args: { item: { ...apiKey, fields: { expiresAt: Date.now() + 90 * DAY } } }
}
export const Expired: Story = {
  args: { item: { ...apiKey, fields: { expiresAt: Date.now() - 4 * DAY } } }
}
export const HostingRenew: Story = { args: { item: hosting } }
