import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { SourceEdit } from './source-edit'
import { CLIENT, CLIENT_BARE, PLATFORMS } from '../../crm.fixtures'
import { seeded } from '@/lib/storybook/seed'

/** «Платформа» of the client: the editor. */
const meta = {
  title: 'Domains/Crm/Client/SourceEdit',
  component: SourceEdit,
  args: { c: CLIENT, patch: () => undefined },
  decorators: [
    seeded([[['platforms', 'list'], PLATFORMS]]),
    (Story): ReactElement => (
      <div className="w-72">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof SourceEdit>

export default meta
type Story = StoryObj<typeof meta>

export const Edit: Story = {}
export const Direct: Story = { args: { c: CLIENT_BARE } }
