import type { Meta, StoryObj } from '@storybook/react-vite'
import { NewVersionDialog } from './new-version-dialog'

const meta = {
  title: 'Domains/Jobs/Resumes/NewVersionDialog',
  component: NewVersionDialog,
  args: {
    open: true,
    onOpenChange: () => undefined,
    source: null,
    suggestedTitle: 'Frontend 2026'
  }
} satisfies Meta<typeof NewVersionDialog>

export default meta
type Story = StoryObj<typeof meta>

export const Open: Story = {}
export const Closed: Story = { args: { open: false } }
