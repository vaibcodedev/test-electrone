import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import type { Credential } from '@shared/domain/credentials'
import { CredentialsSection } from './'
import { CREDENTIALS } from '../../crm-work.fixtures'
import { inRecord } from '@/lib/storybook/in-record'

/** Nine accesses: the count, the search and «Показати ще». */
const MANY: Credential[] = Array.from({ length: 9 }, (_, i) => ({
  ...CREDENTIALS[i % CREDENTIALS.length],
  id: `m${i}`,
  label: `${CREDENTIALS[i % CREDENTIALS.length].label} ${i + 1}`
}))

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
export const Many: Story = { args: { items: MANY } }
/** The client page with many: folding groups, each folded to six. */
export const ClientPageMany: Story = {
  args: {
    owner: { clientId: 'c1' },
    projects: [{ id: 'p1', title: 'Редизайн інтернет-магазину' }],
    items: MANY.map((c, i) => ({ ...c, projectId: i < 3 ? null : 'p1', clientId: 'c1' }))
  }
}
