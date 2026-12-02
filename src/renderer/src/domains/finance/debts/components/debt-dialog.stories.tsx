import type { Meta, StoryObj } from '@storybook/react-vite'
import { DebtDialog } from './debt-dialog'

const meta = {
  title: 'Domains/Finance/Debts/DebtDialog',
  component: DebtDialog,
  args: { open: true, onOpenChange: () => undefined, onCreated: () => undefined }
} satisfies Meta<typeof DebtDialog>

export default meta
type Story = StoryObj<typeof meta>

export const New: Story = {}
