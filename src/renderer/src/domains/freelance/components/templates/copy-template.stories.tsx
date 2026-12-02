import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { CopyTemplateButton } from './copy-template-button'
import { CopyTemplateDialog } from './copy-template-dialog'
import { TEMPLATE } from '../freelance.fixtures'

/** Copying a template: the button and the dialog it opens. */
const meta = {
  title: 'Domains/Freelance/Templates/CopyTemplate',
  component: CopyTemplateButton,
  args: { template: TEMPLATE, version: 0 }
} satisfies Meta<typeof CopyTemplateButton>

export default meta
type Story = StoryObj<typeof meta>

export const Button: Story = {}
export const DialogOpen: Story = {
  render: (args): ReactElement => (
    <CopyTemplateDialog
      template={args.template}
      version={args.version}
      open
      onOpenChange={() => undefined}
    />
  )
}
