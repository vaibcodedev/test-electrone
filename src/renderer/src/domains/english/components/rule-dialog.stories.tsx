import type { Meta, StoryObj } from '@storybook/react-vite'
import { RuleDialog } from './rule-dialog'

const meta = {
  title: 'Domains/English/RuleDialog',
  component: RuleDialog,
  args: { open: true, onOpenChange: () => undefined, onCreated: () => undefined }
} satisfies Meta<typeof RuleDialog>

export default meta
type Story = StoryObj<typeof meta>

export const Open: Story = {}
