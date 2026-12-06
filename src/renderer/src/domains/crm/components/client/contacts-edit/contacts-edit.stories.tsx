import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ContactsEdit } from './contacts-edit'
import { CLIENT, CLIENT_BARE } from '../../crm.fixtures'
import { inRecord } from '@/lib/storybook/in-record'

/** Client contacts in the right column: the editor. */
const meta = {
  title: 'Domains/Crm/Client/ContactsEdit',
  component: ContactsEdit,
  args: { c: CLIENT, patch: () => undefined },
  decorators: [
    inRecord(false),
    (Story): ReactElement => (
      <div className="w-72">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ContactsEdit>

export default meta
type Story = StoryObj<typeof meta>

export const Edit: Story = {}
export const Empty: Story = { args: { c: CLIENT_BARE } }
