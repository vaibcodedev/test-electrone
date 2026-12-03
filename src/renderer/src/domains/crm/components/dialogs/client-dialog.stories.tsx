import type { Meta, StoryObj } from '@storybook/react-vite'
import { ClientDialog } from './client-dialog'
import { PLATFORMS } from '../crm.fixtures'
import { seeded } from '@/lib/storybook/seed'

const meta = {
  title: 'Domains/Crm/Dialogs/ClientDialog',
  component: ClientDialog,
  args: { open: true, onOpenChange: () => undefined },
  decorators: [seeded([[['platforms', 'list'], PLATFORMS]])]
} satisfies Meta<typeof ClientDialog>

export default meta
type Story = StoryObj<typeof meta>

export const Open: Story = {}
export const Closed: Story = { args: { open: false } }
