import type { Meta, StoryObj } from '@storybook/react-vite'
import { withSeed } from '@/lib/story/seed'
import { DESIGNS, MOODBOARD_DETAILS } from '../designs.fixtures'
import { AddDesignsDialog } from './add-designs-dialog'

const meta = {
  title: 'Domains/Designs/AddDesignsDialog',
  component: AddDesignsDialog,
  args: {
    open: true,
    onOpenChange: () => undefined,
    board: { ...MOODBOARD_DETAILS, designs: DESIGNS.slice(0, 1) }
  }
} satisfies Meta<typeof AddDesignsDialog>

export default meta
type Story = StoryObj<typeof meta>

export const WithCandidates: Story = {
  decorators: [
    withSeed([[['designs', 'list', 'infinite', {}, 60], { pages: [DESIGNS], pageParams: [0] }]])
  ]
}
export const NothingToAdd: Story = {}
