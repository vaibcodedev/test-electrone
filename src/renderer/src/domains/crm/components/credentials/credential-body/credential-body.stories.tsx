import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { CREDENTIALS } from '../../crm-work.fixtures'
import { inRecord } from '@/lib/storybook/in-record'
import { CredentialBody } from './'

const [account, server, database, apiKey, , other] = CREDENTIALS

/** An open access card: every field as a table «поле → значення», then the payment and the notes. */
const meta = {
  title: 'Domains/Crm/Credentials/CredentialBody',
  component: CredentialBody,
  args: { item: database, editing: false },
  decorators: [
    inRecord(false),
    (Story): ReactElement => (
      <div className="flex max-w-2xl flex-col rounded-3xl bg-surface p-4">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof CredentialBody>

export default meta
type Story = StoryObj<typeof meta>

export const Database: Story = {}
export const Server: Story = {
  args: { item: { ...server, fields: { ...server.fields, keyPath: '~/.ssh/demo_ed25519' } } }
}
export const Account: Story = { args: { item: account } }
export const ApiKeyWithNotes: Story = {
  args: {
    item: { ...apiKey, notes: 'Ключ лише для вебхуків.\nНовий — у консолі Stripe › Developers.' }
  }
}
/** Under 24rem the labels go above the values (960 with the AI chat). */
export const Narrow: Story = {
  decorators: [
    (Story): ReactElement => (
      <div className="w-64">
        <Story />
      </div>
    )
  ]
}
/** No fields yet: the hint says how to add them. */
export const Empty: Story = {
  args: { item: { ...other, fields: { pairs: [] }, secretsSet: [], hasSecret: false } }
}
