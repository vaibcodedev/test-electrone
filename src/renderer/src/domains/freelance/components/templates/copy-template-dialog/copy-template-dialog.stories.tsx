import type { Meta, StoryObj } from '@storybook/react-vite'
import { CopyTemplateDialog } from './copy-template-dialog'
import { TEMPLATE } from '../../freelance.fixtures'

/** Copying a template: the dialog where the gaps are filled in before the text is copied. */
const meta = {
  title: 'Domains/Freelance/Templates/CopyTemplateDialog',
  component: CopyTemplateDialog,
  args: { template: TEMPLATE, version: 0, open: true, onOpenChange: () => undefined }
} satisfies Meta<typeof CopyTemplateDialog>

export default meta
type Story = StoryObj<typeof meta>

export const Open: Story = {}
export const SecondVersion: Story = { args: { version: 1 } }
