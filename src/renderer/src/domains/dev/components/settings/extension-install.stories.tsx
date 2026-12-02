import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { CAPTURE_OFF } from '../../dev.fixtures'
import { ExtensionInstall } from './extension-install'

const meta = {
  title: 'Domains/Dev/Settings/ExtensionInstall',
  component: ExtensionInstall,
  args: { info: CAPTURE_OFF },
  decorators: [
    (Story): ReactElement => (
      <div className="w-3xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ExtensionInstall>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const NoExtensionFolder: Story = {
  args: { info: { ...CAPTURE_OFF, extensionVersion: null } }
}
