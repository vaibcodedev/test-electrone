import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { SandboxSection } from './sandbox-section'

const meta = {
  title: 'Domains/Settings/SandboxSection',
  component: SandboxSection,
  decorators: [
    (Story): ReactElement => (
      <div className="w-3xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof SandboxSection>

export default meta
type Story = StoryObj<typeof meta>

/** The test mode needs the main process: without it the section shows its empty state. */
export const Default: Story = {}
