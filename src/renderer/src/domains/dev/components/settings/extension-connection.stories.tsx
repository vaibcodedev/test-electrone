import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { CAPTURE_OFF, CAPTURE_PAIRED } from '../../dev.fixtures'
import { ExtensionConnection } from './extension-connection'

const meta = {
  title: 'Domains/Dev/Settings/ExtensionConnection',
  component: ExtensionConnection,
  args: { info: CAPTURE_PAIRED },
  decorators: [
    (Story): ReactElement => (
      <div className="w-3xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ExtensionConnection>

export default meta
type Story = StoryObj<typeof meta>

export const Paired: Story = {}
export const NotPaired: Story = { args: { info: CAPTURE_OFF } }
