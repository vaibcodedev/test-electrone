import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ContactsEdit } from './contacts-edit'
import { ContactsView } from './contacts-view'
import { CLIENT_BARE, CLIENT } from '../crm.fixtures'
import { inRecord } from '@/lib/storybook/in-record'

/** Client contacts in the right column: the read-only list and the editor. */
const meta = {
  title: 'Domains/Crm/Client/Contacts',
  component: ContactsView,
  args: { c: CLIENT },
  decorators: [
    inRecord(false),
    (Story): ReactElement => (
      <div className="w-72">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ContactsView>

export default meta
type Story = StoryObj<typeof meta>

export const View: Story = {}
export const ViewEmpty: Story = { args: { c: CLIENT_BARE } }
export const Edit: Story = {
  render: (args): ReactElement => <ContactsEdit c={args.c} patch={() => undefined} />
}
export const EditEmpty: Story = {
  render: (): ReactElement => <ContactsEdit c={CLIENT_BARE} patch={() => undefined} />
}
