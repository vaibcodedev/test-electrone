import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { SourceView } from './source-view'
import { CLIENT, CLIENT_BARE, PLATFORMS } from '../../crm.fixtures'
import { seeded } from '@/lib/storybook/seed'

/** «Платформа» of the client: where they came from and the profile signals (read-only). */
const meta = {
  title: 'Domains/Crm/Client/SourceView',
  component: SourceView,
  args: { c: CLIENT, platform: 'known' },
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
export const Direct: Story = { args: { c: CLIENT_BARE } }
/** The platform was deleted: the group still says where the client came from. */
export const PlatformDeleted: Story = { args: { platform: 'gone' } }
