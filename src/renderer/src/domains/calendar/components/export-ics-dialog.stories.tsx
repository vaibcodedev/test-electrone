import type { Meta, StoryObj } from '@storybook/react-vite'
import { ExportIcsDialog } from './export-ics-dialog'

const meta = {
  title: 'Domains/Calendar/ExportIcsDialog',
  component: ExportIcsDialog,
  args: { open: true, onOpenChange: () => undefined }
} satisfies Meta<typeof ExportIcsDialog>

export default meta
type Story = StoryObj<typeof meta>

export const Open: Story = {}
