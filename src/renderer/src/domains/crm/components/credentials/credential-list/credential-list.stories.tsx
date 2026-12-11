import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import type { Credential } from '@shared/domain/credentials'
import { CREDENTIALS } from '../../crm-work.fixtures'
import { inRecord } from '@/lib/storybook/in-record'
import { CredentialList } from './credential-list'

/** Ten accesses: the first six, then «Показати ще 4». */
const MANY: Credential[] = Array.from({ length: 10 }, (_, i) => ({
  ...CREDENTIALS[i % CREDENTIALS.length],
  id: `m${i}`,
  label: `${CREDENTIALS[i % CREDENTIALS.length].label} ${i + 1}`
}))

/** A column of access cards folded to the first six. */
const meta = {
  title: 'Domains/Crm/Credentials/CredentialList',
  component: CredentialList,
  args: { items: CREDENTIALS.slice(0, 3), owner: { projectId: 'p1' } },
  decorators: [
    inRecord(false),
    (Story): ReactElement => (
      <div className="max-w-2xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof CredentialList>

export default meta
type Story = StoryObj<typeof meta>

export const Few: Story = {}
export const Many: Story = { args: { items: MANY } }
