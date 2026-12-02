import type { Meta, StoryObj } from '@storybook/react-vite'
import { SandboxMark } from './sandbox-mark'

const meta = {
  title: 'Domains/QuickAdd/SandboxMark',
  component: SandboxMark
} satisfies Meta<typeof SandboxMark>

export default meta
type Story = StoryObj<typeof meta>

/** Drawn only in the test profile; the catalogue runs as the main one, so nothing shows. */
export const Default: Story = {}
