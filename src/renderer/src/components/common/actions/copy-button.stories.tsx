import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { CopyButton } from './copy-button'

const meta = {
  title: 'Common/Actions/CopyButton',
  component: CopyButton,
  args: { text: 'npm run build' }
} satisfies Meta<typeof CopyButton>

export default meta
type Story = StoryObj<typeof meta>

/** Icon only: the name is the tooltip and the aria-label. */
export const IconOnly: Story = {}

export const WithLabel: Story = { args: { label: 'Скопіювати команду', variant: 'subtle' } }

export const Variants: Story = {
  render: (args): ReactElement => (
    <div className="flex flex-wrap items-center gap-3">
      {(['soft', 'subtle', 'lime', 'default', 'ghost', 'code'] as const).map((variant) => (
        <CopyButton key={variant} {...args} variant={variant} />
      ))}
    </div>
  )
}

export const Sizes: Story = {
  render: (args): ReactElement => (
    <div className="flex flex-wrap items-center gap-3">
      <CopyButton {...args} size="xs" label="xs" />
      <CopyButton {...args} size="sm" label="sm" />
      <CopyButton {...args} size="default" label="default" />
      <CopyButton {...args} size="icon-sm" label="icon-sm" />
    </div>
  )
}
