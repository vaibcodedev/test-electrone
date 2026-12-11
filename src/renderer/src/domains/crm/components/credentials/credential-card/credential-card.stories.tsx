import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { CredentialCard } from './'
import { CREDENTIALS } from '../../crm-work.fixtures'
import { inRecord } from '@/lib/storybook/in-record'

const [account, server, database, apiKey, hosting, other] = CREDENTIALS
const OWNER = { projectId: 'p1' }

const meta = {
  title: 'Domains/Crm/Credentials/CredentialCard',
  component: CredentialCard,
  args: { item: account, owner: OWNER },
  decorators: [
    inRecord(false),
    (Story): ReactElement => (
      <div className="max-w-2xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof CredentialCard>

export default meta
type Story = StoryObj<typeof meta>

export const Account: Story = {}
/** Open: every field as a table, the payment and the notes. */
export const ServerOpen: Story = { args: { item: server, defaultOpen: true } }
export const DatabaseOpen: Story = { args: { item: database, defaultOpen: true } }
/** A card under 24rem (960 with the AI chat): the primary action keeps only its icon. */
export const Narrow: Story = {
  args: { item: server },
  decorators: [
    (Story): ReactElement => (
      <div className="w-72">
        <Story />
      </div>
    )
  ]
}
export const Server: Story = { args: { item: server } }
export const Database: Story = { args: { item: database } }
export const ApiKeyExpiring: Story = { args: { item: apiKey } }
export const HostingExpired: Story = { args: { item: hosting } }
export const OtherPairs: Story = { args: { item: other } }
export const EditMode: Story = { decorators: [inRecord(true)] }
export const WithPayment: Story = {
  args: {
    item: {
      ...hosting,
      payment: {
        id: 's1',
        title: 'Домен shop.example.com',
        amount: 15,
        currency: 'USD',
        period: 'yearly',
        ownExpense: true,
        active: true,
        nextAt: Date.now() + 40 * 86_400_000
      }
    }
  }
}
/** A long name stops at two lines; the main line stays one, the whole of it on hover. */
export const LongLabel: Story = {
  args: {
    item: {
      ...database,
      label:
        'Продакшн-база магазину з усіма замовленнями, клієнтами й історією платежів за п’ять років',
      fields: {
        ...database.fields,
        host: 'very-long-database-host-name.eu-central-1.rds.amazonaws.com'
      }
    }
  }
}
