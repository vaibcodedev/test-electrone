import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { CREDENTIALS } from '../crm-work.fixtures'
import { inRecord } from '@/lib/storybook/in-record'
import { CredentialBody } from './credential-body'

const [account, , database, , , other] = CREDENTIALS

const meta = {
  title: 'Domains/Crm/Credentials/CredentialBody',
  component: CredentialBody,
  args: { item: database, editing: false },
  decorators: [
    inRecord(false),
    (Story): ReactElement => (
      <div className="flex max-w-2xl flex-col gap-3">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof CredentialBody>

export default meta
type Story = StoryObj<typeof meta>

export const Database: Story = {}
export const Account: Story = { args: { item: account } }
/** No fields yet: the hint says how to add them. */
export const Empty: Story = {
  args: { item: { ...other, fields: { pairs: [] }, secretsSet: [], hasSecret: false } }
}
