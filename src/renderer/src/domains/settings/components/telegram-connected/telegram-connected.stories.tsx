import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { TELEGRAM_CONNECTED, TELEGRAM_ERROR } from '../../settings.fixtures'
import { TelegramConnected } from './'

const meta = {
  title: 'Domains/Settings/TelegramConnected',
  component: TelegramConnected,
  args: { status: TELEGRAM_CONNECTED },
  decorators: [
    (Story): ReactElement => (
      <div className="w-xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof TelegramConnected>

export default meta
type Story = StoryObj<typeof meta>

/** Working: «працює», what came in, «Відв’язати». */
export const Working: Story = {}
export const Failing: Story = { args: { status: TELEGRAM_ERROR } }
export const SwitchedOff: Story = { args: { status: { ...TELEGRAM_CONNECTED, enabled: false } } }
