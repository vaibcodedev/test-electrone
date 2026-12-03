import type { Meta, StoryObj } from '@storybook/react-vite'
import { SandboxBadge } from './sandbox-badge'

const meta = { title: 'Layouts/SandboxBadge', component: SandboxBadge } satisfies Meta<
  typeof SandboxBadge
>

export default meta
type Story = StoryObj<typeof meta>

/**
 * Drawn only in the test-mode profile (`--vault-sandbox`, read once from the window URL); Storybook runs the real
 * profile, so the canvas is empty here.
 */
export const RealProfile: Story = {}
