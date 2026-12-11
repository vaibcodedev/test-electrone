import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { CREDENTIALS } from '../../crm-work.fixtures'
import { inRecord } from '@/lib/storybook/in-record'
import { Collapsible } from '@/components/ui/collapsible'
import { CredentialActions } from './'

const [account, server, database] = CREDENTIALS

/** The card's corner: the kind's primary action, the fold, the pencil while editing (deleting is in «⋯»). */
const meta = {
  title: 'Domains/Crm/Credentials/CredentialActions',
  component: CredentialActions,
  args: { item: server, open: false, onEdit: () => undefined },
  decorators: [
    (Story, ctx): ReactElement => (
      <Collapsible open={ctx.args.open} className="@container/credential flex w-96 gap-1">
        <Story />
      </Collapsible>
    )
  ]
} satisfies Meta<typeof CredentialActions>

export default meta
type Story = StoryObj<typeof meta>

export const Reading: Story = { decorators: [inRecord(false)] }
export const Open: Story = { args: { open: true }, decorators: [inRecord(false)] }
/** While the record is edited: the pencil too. */
export const Editing: Story = { decorators: [inRecord(true)] }
export const Account: Story = { args: { item: account }, decorators: [inRecord(false)] }
export const Database: Story = { args: { item: database }, decorators: [inRecord(false)] }
