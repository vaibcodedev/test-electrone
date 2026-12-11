import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { PrimaryAction } from './primary-action'
import { CREDENTIALS } from '../../crm-work.fixtures'

const [account, server, database, apiKey, hosting] = CREDENTIALS

/** The one prominent action of an access card, by kind. `narrow` — the icon only (a card under 24rem). */
const meta = {
  title: 'Domains/Crm/Credentials/PrimaryAction',
  component: PrimaryAction,
  args: { item: server },
  decorators: [
    (Story): ReactElement => (
      <div className="@container/credential w-96">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof PrimaryAction>

export default meta
type Story = StoryObj<typeof meta>

export const ServerTerminal: Story = {}
export const DatabaseConnection: Story = { args: { item: database } }
export const AccountOpen: Story = { args: { item: account } }
export const HostingOpen: Story = {
  args: { item: { ...hosting, url: 'https://panel.example.com' } }
}
export const ApiKeyCopy: Story = { args: { item: apiKey } }
export const PasswordFallback: Story = {
  args: { item: { ...account, kind: 'mail', url: '', login: 'info@example.com' } }
}
export const Narrow: Story = {
  decorators: [
    (Story): ReactElement => (
      <div className="@container/credential w-60">
        <Story />
      </div>
    )
  ]
}
