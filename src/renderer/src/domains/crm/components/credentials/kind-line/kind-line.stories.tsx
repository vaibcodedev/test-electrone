import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { KindLine } from './kind-line'
import { CREDENTIALS } from '../../crm-work.fixtures'

const [account, server, database, apiKey, hosting] = CREDENTIALS

/** Kind and its details under the access's name, with the 2FA and term badges. */
const meta = {
  title: 'Domains/Crm/Credentials/KindLine',
  component: KindLine,
  args: { item: server },
  decorators: [
    (Story): ReactElement => (
      <p className="flex w-96 flex-wrap items-center gap-x-1.5 gap-y-1 text-caption text-muted-foreground">
        <Story />
      </p>
    )
  ]
} satisfies Meta<typeof KindLine>

export default meta
type Story = StoryObj<typeof meta>

export const Server: Story = {}
export const AccountWith2fa: Story = { args: { item: account } }
export const Database: Story = {
  args: { item: { ...database, fields: { ...database.fields, ssl: true } } }
}
export const ApiKeyExpiring: Story = { args: { item: apiKey } }
export const HostingExpired: Story = { args: { item: hosting } }
