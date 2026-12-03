import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { CredentialForm } from './credential-form'
import { CREDENTIALS } from '../crm-work.fixtures'
import { inRecord } from '@/lib/storybook/in-record'

const meta = {
  title: 'Domains/Crm/Credentials/CredentialForm',
  component: CredentialForm,
  args: { owner: { projectId: 'p1' }, onDone: () => undefined },
  decorators: [
    inRecord(true),
    (Story): ReactElement => (
      <div className="max-w-2xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof CredentialForm>

export default meta
type Story = StoryObj<typeof meta>

/** A new access: the form starts with the kind picker. */
export const New: Story = {}
export const EditAccount: Story = { args: { initial: CREDENTIALS[0] } }
export const EditServer: Story = { args: { initial: CREDENTIALS[1] } }
export const EditOther: Story = { args: { initial: CREDENTIALS[5] } }
export const ClientPageOwners: Story = {
  args: {
    owner: { clientId: 'c1' },
    owners: { clientId: 'c1', projects: [{ id: 'p1', title: 'Редизайн інтернет-магазину' }] }
  }
}
