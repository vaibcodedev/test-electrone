import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ContactsView } from './contacts-view'
import { CLIENT, CLIENT_BARE } from '../../crm.fixtures'
import { inRecord } from '@/lib/storybook/in-record'

/** Client contacts in the right column: the read-only list. */
const meta = {
  title: 'Domains/Crm/Client/ContactsView',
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
export const Empty: Story = { args: { c: CLIENT_BARE } }
