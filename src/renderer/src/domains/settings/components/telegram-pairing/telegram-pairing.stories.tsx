import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { TELEGRAM_UNPAIRED } from '../../settings.fixtures'
import { TelegramPairing } from './'

const meta = {
  title: 'Domains/Settings/TelegramPairing',
  component: TelegramPairing,
  args: { status: TELEGRAM_UNPAIRED },
  decorators: [
    (Story): ReactElement => (
      <div className="w-xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof TelegramPairing>

export default meta
type Story = StoryObj<typeof meta>

/** No code asked yet: «Отримати код». The code itself — TelegramPairingCode (its time left is real-time here). */
export const NoCode: Story = {}
