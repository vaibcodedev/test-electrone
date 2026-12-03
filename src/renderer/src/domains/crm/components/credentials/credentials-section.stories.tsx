import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { CredentialsSection } from './credentials-section'
import { CREDENTIALS } from '../crm-work.fixtures'
import { inRecord } from '@/lib/storybook/in-record'

const meta = {
  title: 'Domains/Crm/Credentials/CredentialsSection',
  component: CredentialsSection,
  args: { items: CREDENTIALS, owner: { projectId: 'p1' } },
  decorators: [
    inRecord(false),
    (Story): ReactElement => (
      <div className="max-w-2xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof CredentialsSection>

export default meta
type Story = StoryObj<typeof meta>

export const Project: Story = {}
export const Empty: Story = { args: { items: [] } }
export const EditMode: Story = { decorators: [inRecord(true)] }
/** The client page: accesses grouped by owner («Загальні», then per project). */
export const ClientPage: Story = {
  args: {
    owner: { clientId: 'c1' },
    projects: [{ id: 'p1', title: 'Редизайн інтернет-магазину' }],
    items: [{ ...CREDENTIALS[0], projectId: null, clientId: 'c1' }, CREDENTIALS[1], CREDENTIALS[2]]
  }
}
