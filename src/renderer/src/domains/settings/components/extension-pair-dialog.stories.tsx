import type { Meta, StoryObj } from '@storybook/react-vite'
import { ExtensionPairDialog } from './extension-pair-dialog'

const meta = {
  title: 'Domains/Settings/ExtensionPairDialog',
  component: ExtensionPairDialog
} satisfies Meta<typeof ExtensionPairDialog>

export default meta
type Story = StoryObj<typeof meta>

/** Shown only while the browser extension asks to pair: with no request there is nothing to draw. */
export const NoRequest: Story = {}
