import type { Meta, StoryObj } from '@storybook/react-vite'
import { ImportWordsDialog } from './import-words-dialog'

const meta = {
  title: 'Domains/English/ImportWordsDialog',
  component: ImportWordsDialog,
  args: { open: true, onOpenChange: () => undefined }
} satisfies Meta<typeof ImportWordsDialog>

export default meta
type Story = StoryObj<typeof meta>

/** Before a file is chosen; the mapping and preview appear after picking a CSV. */
export const Open: Story = {}
