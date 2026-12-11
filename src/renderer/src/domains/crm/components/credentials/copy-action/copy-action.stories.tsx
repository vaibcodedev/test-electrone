import type { Meta, StoryObj } from '@storybook/react-vite'
import { CopyAction } from './copy-action'

/** The named copy of an access card: ✓ for a moment after a copy. */
const meta = {
  title: 'Domains/Crm/Credentials/CopyAction',
  component: CopyAction,
  args: { label: 'Скопіювати адресу', onCopy: async (): Promise<boolean> => true }
} satisfies Meta<typeof CopyAction>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
/** Copying failed (the toast says why): the icon stays. */
export const Failed: Story = { args: { onCopy: async () => false } }
export const Disabled: Story = { args: { label: 'Скопіювати код 2FA', disabled: true } }
