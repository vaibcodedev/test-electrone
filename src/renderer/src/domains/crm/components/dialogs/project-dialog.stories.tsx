import type { Meta, StoryObj } from '@storybook/react-vite'
import { ProjectDialog } from './project-dialog'
import { CLIENT_SUMMARY, PLATFORMS } from '../crm.fixtures'
import { seeded } from '@/lib/storybook/seed'

const meta = {
  title: 'Domains/Crm/Dialogs/ProjectDialog',
  component: ProjectDialog,
  args: { open: true, onOpenChange: () => undefined },
  decorators: [
    seeded([
      [['platforms', 'list'], PLATFORMS],
      [['clients', 'get', 'c1'], CLIENT_SUMMARY]
    ])
  ]
} satisfies Meta<typeof ProjectDialog>

export default meta
type Story = StoryObj<typeof meta>

export const Open: Story = {}
/** Opened from a client page: the client is preselected. */
export const ForClient: Story = { args: { clientId: 'c1' } }
export const Closed: Story = { args: { open: false } }
