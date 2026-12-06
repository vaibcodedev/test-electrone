import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { MissingApplication } from './missing-application'

/** The «vacancy not found» state of the editor. */
const meta = {
  title: 'Domains/Jobs/Applications/MissingApplication',
  component: MissingApplication,
  args: { onClose: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="h-[420px] w-[560px] overflow-hidden rounded-2xl bg-card">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof MissingApplication>

export default meta
type Story = StoryObj<typeof meta>

export const Missing: Story = {}
