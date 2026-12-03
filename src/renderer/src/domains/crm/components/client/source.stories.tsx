import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { SourceEdit } from './source-edit'
import { SourceView } from './source-view'
import { CLIENT, CLIENT_BARE, PLATFORMS } from '../crm.fixtures'
import { seeded } from '@/lib/storybook/seed'

/** «Платформа» of the client: where they came from and the profile signals. */
const meta = {
  title: 'Domains/Crm/Client/Source',
  component: SourceView,
  args: { c: CLIENT },
  decorators: [
    seeded([[['platforms', 'list'], PLATFORMS]]),
    (Story): ReactElement => (
      <div className="w-72">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof SourceView>

export default meta
type Story = StoryObj<typeof meta>

export const View: Story = {}
export const ViewDirect: Story = { args: { c: CLIENT_BARE } }
export const Edit: Story = {
  render: (args): ReactElement => <SourceEdit c={args.c} patch={() => undefined} />
}
export const EditDirect: Story = {
  render: (): ReactElement => <SourceEdit c={CLIENT_BARE} patch={() => undefined} />
}
