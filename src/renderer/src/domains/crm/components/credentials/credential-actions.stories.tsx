import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { credentialMainLine } from '@shared/domain/credentials'
import { CREDENTIALS } from '../crm-work.fixtures'
import { inRecord } from '@/lib/storybook/in-record'
import { CredentialActions } from './credential-actions'

const [, server] = CREDENTIALS

const meta = {
  title: 'Domains/Crm/Credentials/CredentialActions',
  component: CredentialActions,
  args: { item: server, line: credentialMainLine(server), onEdit: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="flex gap-1">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof CredentialActions>

export default meta
type Story = StoryObj<typeof meta>

export const Reading: Story = { decorators: [inRecord(false)] }
/** While the record is edited: the pencil and «Видалити доступ» too. */
export const Editing: Story = { decorators: [inRecord(true)] }
