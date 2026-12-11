import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { MainLine } from './main-line'
import { CREDENTIALS } from '../../crm-work.fixtures'

const [account, server, database, apiKey] = CREDENTIALS

/** The access's main line with its named copy (none where the line isn't a value to paste). */
const meta = {
  title: 'Domains/Crm/Credentials/MainLine',
  component: MainLine,
  args: { item: server },
  decorators: [
    (Story): ReactElement => (
      <div className="w-80">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof MainLine>

export default meta
type Story = StoryObj<typeof meta>

export const Server: Story = {}
export const AccountLogin: Story = { args: { item: account } }
/** The primary action copies the connection string, so the line has no copy of its own. */
export const DatabaseNoCopy: Story = { args: { item: database } }
/** A service name is not something to paste. */
export const ApiKeyNoCopy: Story = { args: { item: apiKey } }
export const LongHost: Story = {
  args: {
    item: {
      ...server,
      fields: { ...server.fields, host: 'very-long-server-name.eu-central-1.compute.example.com' }
    }
  }
}
