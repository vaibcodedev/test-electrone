import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { CAPTURE_PAIRED } from '../../dev.fixtures'
import { ExtensionManualKey } from './extension-manual-key'

const meta = {
  title: 'Domains/Dev/Settings/ExtensionManualKey',
  component: ExtensionManualKey,
  args: { info: CAPTURE_PAIRED },
  decorators: [
    (Story): ReactElement => (
      <div className="w-xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ExtensionManualKey>

export default meta
type Story = StoryObj<typeof meta>

export const Collapsed: Story = {}
