import type { Meta, StoryObj } from '@storybook/react-vite'
import { QuickKeys } from './quick-keys'

const meta = {
  title: 'Domains/Guide/Blocks/QuickKeys',
  component: QuickKeys
} satisfies Meta<typeof QuickKeys>

export default meta
type Story = StoryObj<typeof meta>

/** The quick-add shortcut from the settings (the default one here). */
export const Default: Story = {}
