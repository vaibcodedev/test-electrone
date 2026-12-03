import type { Meta, StoryObj } from '@storybook/react-vite'
import { seeded } from '@/lib/storybook/seed'
import { DESIGN, DESIGNS } from './designs.fixtures'
import { DesignDialog } from './design-dialog'

const meta = {
  title: 'Domains/Designs/DesignDialog',
  component: DesignDialog,
  args: {
    id: DESIGN.id,
    ids: DESIGNS.map((d) => d.id),
    onOpen: () => undefined,
    onClose: () => undefined
  },
  decorators: [seeded([[['designs', 'get', DESIGN.id], DESIGN]])]
} satisfies Meta<typeof DesignDialog>

export default meta
type Story = StoryObj<typeof meta>

export const Open: Story = {}
export const Closed: Story = { args: { id: null } }
