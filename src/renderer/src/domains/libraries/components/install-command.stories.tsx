import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { InstallCommand } from './install-command'

const meta = {
  title: 'Domains/Libraries/InstallCommand',
  component: InstallCommand,
  args: { cmd: 'npm i framer-motion' },
  decorators: [
    (Story): ReactElement => (
      <div className="w-80">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof InstallCommand>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Long: Story = {
  args: { cmd: 'npm install @very-long-organisation-name/extremely-long-package-name' }
}
export const OnInk: Story = {
  args: { onInk: true },
  decorators: [
    (Story): ReactElement => (
      <div className="rounded-2xl bg-ink p-3">
        <Story />
      </div>
    )
  ]
}
/** Empty command: nothing is drawn. */
export const Empty: Story = { args: { cmd: '' } }
