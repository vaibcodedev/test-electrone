import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { DropOverlay } from './drop-overlay'

const meta = {
  title: 'Domains/Designs/DropOverlay',
  component: DropOverlay,
  args: { show: true },
  decorators: [
    (Story): ReactElement => (
      <div className="relative h-64 w-120 rounded-3xl bg-surface">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof DropOverlay>

export default meta
type Story = StoryObj<typeof meta>

export const Shown: Story = {}
export const CustomLabel: Story = { args: { label: 'Відпустіть, щоб додати файл' } }
export const Hidden: Story = { args: { show: false } }
