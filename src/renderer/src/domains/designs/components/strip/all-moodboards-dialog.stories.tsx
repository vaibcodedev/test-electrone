import type { Meta, StoryObj } from '@storybook/react-vite'
import { seeded } from '@/lib/storybook/seed'
import { MOODBOARDS } from '../designs.fixtures'
import { AllMoodboardsDialog } from './all-moodboards-dialog'

const meta = {
  title: 'Domains/Designs/AllMoodboardsDialog',
  component: AllMoodboardsDialog,
  args: { open: true, onOpenChange: () => undefined },
  decorators: [
    seeded([
      [['moodboards', 'list', 'infinite', {}, 100], { pages: [MOODBOARDS], pageParams: [0] }]
    ])
  ]
} satisfies Meta<typeof AllMoodboardsDialog>

export default meta
type Story = StoryObj<typeof meta>

export const Open: Story = {}
export const Closed: Story = { args: { open: false } }
