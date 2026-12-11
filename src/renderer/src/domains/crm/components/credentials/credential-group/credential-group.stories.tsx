import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { CREDENTIALS } from '../../crm-work.fixtures'
import { inRecord } from '@/lib/storybook/in-record'
import { CredentialGroup } from './credential-group'

/** One owner's accesses on the client page under a folding header. */
const meta = {
  title: 'Domains/Crm/Credentials/CredentialGroup',
  component: CredentialGroup,
  args: {
    project: { id: 'p1', title: 'Редизайн інтернет-магазину' },
    items: CREDENTIALS.slice(1, 3),
    owner: { clientId: 'c1' }
  },
  decorators: [
    inRecord(false),
    (Story): ReactElement => (
      <div className="max-w-2xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof CredentialGroup>

export default meta
type Story = StoryObj<typeof meta>

export const Project: Story = {}
export const Own: Story = { args: { project: null, items: CREDENTIALS.slice(0, 1) } }
/** While the section is searched the group can't fold: a match is never hidden. */
export const Searched: Story = { args: { forceOpen: true } }
export const LongProjectName: Story = {
  args: {
    project: {
      id: 'p2',
      title: 'Дуже довга назва проєкту для клієнта з кількома сайтами й мобільним застосунком'
    }
  }
}
